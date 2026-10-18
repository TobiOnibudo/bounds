import { NextResponse } from "next/server";

import { deleteUserData } from "@/server/db/delete-user";
import { revokeRefreshToken } from "@/server/snaptrade/oauth";
import { getSession } from "@/server/session";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const { userId, refreshToken } = session.auth;
  try {
    await deleteUserData(userId);
  } catch {
    return NextResponse.json({ error: "deletion_failed" }, { status: 500 });
  }

  session.destroy();
  await revokeRefreshToken(refreshToken);
  return NextResponse.redirect(new URL("/?data_deleted=true", request.url), {
    status: 303,
  });
}
