import { NextResponse } from "next/server";
import { z } from "zod";

import { isAgentPaused, setAgentPaused } from "@/server/db/agent-state";
import { getSession } from "@/server/session";

const PauseSchema = z.object({ paused: z.boolean() });

export async function GET() {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }
  return NextResponse.json({
    paused: await isAgentPaused(session.auth.userId),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }
  const body = PauseSchema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  await setAgentPaused(session.auth.userId, body.data.paused);
  return NextResponse.json({ paused: body.data.paused });
}
