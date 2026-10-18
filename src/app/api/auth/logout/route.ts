import { NextResponse } from "next/server";

import { revokeRefreshToken } from "@/server/snaptrade/oauth";
import { getSession } from "@/server/session";

export async function POST(request: Request) {
  const session = await getSession();
  const refreshToken = session.auth?.refreshToken;
  session.destroy();

  if (refreshToken) await revokeRefreshToken(refreshToken);
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
