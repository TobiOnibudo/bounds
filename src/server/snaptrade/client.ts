import "server-only";

import { type Result } from "@/domain/result";
import { PROVIDER_TIMEOUT_MS } from "@/lib/config";
import { refreshAccessToken } from "@/server/snaptrade/oauth";
import { getSession } from "@/server/session";

const API_ORIGIN = "https://api.snaptrade.com";

export type SnapTradeClientError =
  | "not_authenticated"
  | "authentication_expired"
  | "provider_unavailable"
  | "invalid_response";

async function rotateTokens(): Promise<Result<string, SnapTradeClientError>> {
  const session = await getSession();
  if (!session.auth) return { ok: false, error: "not_authenticated" };

  const refreshed = await refreshAccessToken(session.auth.refreshToken);
  if (!refreshed.ok) {
    session.destroy();
    return { ok: false, error: "authentication_expired" };
  }

  session.auth = {
    ...session.auth,
    accessToken: refreshed.value.accessToken,
    refreshToken: refreshed.value.refreshToken,
    expiresAt: refreshed.value.expiresAt,
    scope: refreshed.value.scope,
  };
  await session.save();
  return { ok: true, value: refreshed.value.accessToken };
}

async function currentAccessToken(): Promise<
  Result<string, SnapTradeClientError>
> {
  const session = await getSession();
  if (!session.auth) return { ok: false, error: "not_authenticated" };
  if (session.auth.expiresAt - Date.now() < 60_000) return rotateTokens();
  return { ok: true, value: session.auth.accessToken };
}

async function request(path: string, accessToken: string): Promise<Response> {
  return fetch(new URL(path, API_ORIGIN), {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
}

export async function snapTradeGet(
  path: string,
): Promise<Result<unknown, SnapTradeClientError>> {
  try {
    let token = await currentAccessToken();
    if (!token.ok) return token;

    let response = await request(path, token.value);
    if (response.status === 401) {
      token = await rotateTokens();
      if (!token.ok) return token;
      response = await request(path, token.value);
    }

    if (!response.ok) return { ok: false, error: "provider_unavailable" };
    return { ok: true, value: await response.json() };
  } catch {
    return { ok: false, error: "provider_unavailable" };
  }
}
