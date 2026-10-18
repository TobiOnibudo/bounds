import { NextResponse } from "next/server";

import { listDecisions } from "@/server/db/decisions";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }
  return NextResponse.json(await listDecisions(session.auth.userId));
}
