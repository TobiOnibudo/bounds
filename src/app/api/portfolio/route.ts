import { NextResponse } from "next/server";

import { fetchPortfolio } from "@/server/snaptrade/portfolio-service";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const result = await fetchPortfolio(session.auth.userId);
  return result.ok
    ? NextResponse.json(result.value)
    : NextResponse.json({ error: result.error }, { status: 503 });
}

export const maxDuration = 30;
