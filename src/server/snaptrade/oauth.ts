import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { sealData, unsealData } from "iron-session";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

import { type Result } from "@/domain/result";
import { PROVIDER_TIMEOUT_MS } from "@/lib/config";
import { getServerEnv } from "@/lib/env";

const DISCOVERY_URL =
  "https://api.snaptrade.com/.well-known/openid-configuration";
const OAUTH_SCOPE = "openid read";
const OAUTH_STATE_TTL_SECONDS = 10 * 60;

const DiscoverySchema = z.object({
  issuer: z.url(),
  authorization_endpoint: z.url(),
  token_endpoint: z.url(),
  revocation_endpoint: z.url().optional(),
  jwks_uri: z.url(),
  code_challenge_methods_supported: z.array(z.string()),
});

const TokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  token_type: z.literal("Bearer"),
  scope: z.string(),
  id_token: z.string().min(1).optional(),
});

const IdentitySchema = z.object({
  sub: z.uuid(),
  nonce: z.string(),
});

const OAuthStateSchema = z.object({
  nonce: z.string().min(1),
  codeVerifier: z.string().min(1),
});

export interface OAuthAttempt {
  state: string;
  nonce: string;
  codeVerifier: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
  idToken?: string;
}

export type OAuthError =
  | "discovery_unavailable"
  | "unsupported_pkce"
  | "token_exchange_failed"
  | "invalid_token_response"
  | "invalid_identity";

let cachedDiscovery: z.infer<typeof DiscoverySchema> | undefined;

function base64Url(bytes: Buffer): string {
  return bytes.toString("base64url");
}

export async function sealOAuthState(input: {
  nonce: string;
  codeVerifier: string;
}): Promise<string> {
  return sealData(input, {
    password: getServerEnv().SESSION_SECRET,
    ttl: OAUTH_STATE_TTL_SECONDS,
  });
}

export async function unsealOAuthState(
  state: string,
): Promise<Result<z.infer<typeof OAuthStateSchema>, "invalid_state">> {
  try {
    const value = await unsealData<unknown>(state, {
      password: getServerEnv().SESSION_SECRET,
    });
    const parsed = OAuthStateSchema.safeParse(value);
    return parsed.success
      ? { ok: true, value: parsed.data }
      : { ok: false, error: "invalid_state" };
  } catch {
    return { ok: false, error: "invalid_state" };
  }
}

async function discover() {
  if (cachedDiscovery) return cachedDiscovery;
  const response = await fetch(DISCOVERY_URL, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("OAuth discovery failed");
  cachedDiscovery = DiscoverySchema.parse(await response.json());
  return cachedDiscovery;
}

export async function createAuthorizationRequest(): Promise<
  Result<{ url: string; attempt: OAuthAttempt }, OAuthError>
> {
  try {
    const metadata = await discover();
    if (!metadata.code_challenge_methods_supported.includes("S256")) {
      return { ok: false, error: "unsupported_pkce" };
    }

    const env = getServerEnv();
    const nonce = base64Url(randomBytes(32));
    const codeVerifier = base64Url(randomBytes(64));
    const attempt = {
      state: await sealOAuthState({ nonce, codeVerifier }),
      nonce,
      codeVerifier,
    };
    const challenge = createHash("sha256")
      .update(attempt.codeVerifier)
      .digest("base64url");
    const url = new URL(metadata.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: env.SNAPTRADE_OAUTH_CLIENT_ID,
      redirect_uri: env.SNAPTRADE_OAUTH_REDIRECT_URI,
      scope: OAUTH_SCOPE,
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();

    return { ok: true, value: { url: url.toString(), attempt } };
  } catch {
    return { ok: false, error: "discovery_unavailable" };
  }
}

function basicAuthorization(): string {
  const env = getServerEnv();
  return `Basic ${Buffer.from(
    `${env.SNAPTRADE_OAUTH_CLIENT_ID}:${env.SNAPTRADE_OAUTH_CLIENT_SECRET}`,
  ).toString("base64")}`;
}

function mapTokens(tokens: z.infer<typeof TokenSchema>): OAuthTokens {
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
    scope: tokens.scope,
    idToken: tokens.id_token,
  };
}

export async function exchangeAuthorizationCode(
  code: string,
  codeVerifier: string,
): Promise<Result<OAuthTokens, OAuthError>> {
  try {
    const [metadata, env] = await Promise.all([
      discover(),
      Promise.resolve(getServerEnv()),
    ]);
    const response = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: basicAuthorization(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: codeVerifier,
        redirect_uri: env.SNAPTRADE_OAUTH_REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "token_exchange_failed" };
    const parsed = TokenSchema.safeParse(await response.json());
    if (!parsed.success || !parsed.data.id_token) {
      return { ok: false, error: "invalid_token_response" };
    }
    return { ok: true, value: mapTokens(parsed.data) };
  } catch {
    return { ok: false, error: "token_exchange_failed" };
  }
}

export async function verifyIdentity(
  idToken: string,
  expectedNonce: string,
): Promise<Result<{ snaptradeUserRef: string }, OAuthError>> {
  try {
    const [metadata, env] = await Promise.all([
      discover(),
      Promise.resolve(getServerEnv()),
    ]);
    const jwks = createRemoteJWKSet(new URL(metadata.jwks_uri));
    const verified = await jwtVerify(idToken, jwks, {
      issuer: metadata.issuer,
      audience: env.SNAPTRADE_OAUTH_CLIENT_ID,
    });
    const identity = IdentitySchema.parse(verified.payload);
    if (identity.nonce !== expectedNonce) {
      return { ok: false, error: "invalid_identity" };
    }
    return {
      ok: true,
      value: { snaptradeUserRef: identity.sub },
    };
  } catch {
    return { ok: false, error: "invalid_identity" };
  }
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<Result<OAuthTokens, OAuthError>> {
  try {
    const metadata = await discover();
    const response = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: basicAuthorization(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "token_exchange_failed" };
    const parsed = TokenSchema.omit({ id_token: true }).safeParse(
      await response.json(),
    );
    if (!parsed.success) return { ok: false, error: "invalid_token_response" };
    return { ok: true, value: mapTokens(parsed.data) };
  } catch {
    return { ok: false, error: "token_exchange_failed" };
  }
}

export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  try {
    const metadata = await discover();
    if (!metadata.revocation_endpoint) return;
    await fetch(metadata.revocation_endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: basicAuthorization(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        token: refreshToken,
        token_type_hint: "refresh_token",
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    // Logout remains local-first; provider revocation can safely fail closed.
  }
}
