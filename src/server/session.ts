import "server-only";

import { cookies } from "next/headers";
import { getIronSession, type IronSession } from "iron-session";

import { getServerEnv } from "@/lib/env";

export interface SessionData {
  oauthAttempt?: {
    state: string;
    nonce: string;
    codeVerifier: string;
  };
  auth?: {
    userId: string;
    snaptradeUserRef: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    scope: string;
  };
}

export async function getSession(): Promise<IronSession<SessionData>> {
  const env = getServerEnv();
  return getIronSession<SessionData>(await cookies(), {
    password: env.SESSION_SECRET,
    cookieName: "bounds_session",
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  });
}
