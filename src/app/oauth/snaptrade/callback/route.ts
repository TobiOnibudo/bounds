import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDatabase } from "@/server/db/client";
import { users } from "@/server/db/schema";
import {
  exchangeAuthorizationCode,
  verifyIdentity,
} from "@/server/snaptrade/oauth";
import { getSession } from "@/server/session";

const CallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});

function redirectWithError(request: Request, error: string) {
  return NextResponse.redirect(new URL(`/?auth_error=${error}`, request.url));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.has("error")) {
    return redirectWithError(request, "access_denied");
  }

  const parsed = CallbackSchema.safeParse({
    code: url.searchParams.get("code"),
    state: url.searchParams.get("state"),
  });
  const session = await getSession();
  const attempt = session.oauthAttempt;
  delete session.oauthAttempt;
  await session.save();

  if (!parsed.success || !attempt || parsed.data.state !== attempt.state) {
    return redirectWithError(request, "invalid_state");
  }

  const tokens = await exchangeAuthorizationCode(
    parsed.data.code,
    attempt.codeVerifier,
  );
  if (!tokens.ok || !tokens.value.idToken) {
    return redirectWithError(request, "token_exchange_failed");
  }

  const identity = await verifyIdentity(tokens.value.idToken, attempt.nonce);
  if (!identity.ok) return redirectWithError(request, "invalid_identity");

  const db = getDatabase();
  const [user] = await db
    .insert(users)
    .values({ snaptradeUserRef: identity.value.snaptradeUserRef })
    .onConflictDoUpdate({
      target: users.snaptradeUserRef,
      set: { snaptradeUserRef: identity.value.snaptradeUserRef },
    })
    .returning({ id: users.id });

  if (!user) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.snaptradeUserRef, identity.value.snaptradeUserRef))
      .limit(1);
    if (!existing) return redirectWithError(request, "session_failed");
    session.auth = {
      userId: existing.id,
      snaptradeUserRef: identity.value.snaptradeUserRef,
      accessToken: tokens.value.accessToken,
      refreshToken: tokens.value.refreshToken,
      expiresAt: tokens.value.expiresAt,
      scope: tokens.value.scope,
    };
  } else {
    session.auth = {
      userId: user.id,
      snaptradeUserRef: identity.value.snaptradeUserRef,
      accessToken: tokens.value.accessToken,
      refreshToken: tokens.value.refreshToken,
      expiresAt: tokens.value.expiresAt,
      scope: tokens.value.scope,
    };
  }
  await session.save();

  return NextResponse.redirect(new URL("/portfolio", request.url));
}

export const maxDuration = 30;
