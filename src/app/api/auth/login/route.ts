import { NextResponse } from "next/server";

import { getServerEnv } from "@/lib/env";
import { createAuthorizationRequest } from "@/server/snaptrade/oauth";
import { getSession } from "@/server/session";

export async function GET() {
  const authorization = await createAuthorizationRequest();
  if (!authorization.ok) {
    return NextResponse.redirect(
      new URL(
        "/?auth_error=provider_unavailable",
        getServerEnv().SNAPTRADE_OAUTH_REDIRECT_URI,
      ),
    );
  }

  const session = await getSession();
  session.oauthAttempt = authorization.value.attempt;
  await session.save();
  return NextResponse.redirect(authorization.value.url);
}
