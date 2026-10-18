import { NextResponse } from "next/server";
import { z } from "zod";

import { runAgent } from "@/server/agent/run-agent";
import { getSession } from "@/server/session";

const RunSchema = z.object({
  ticker: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9.-]{0,9}$/)
    .optional()
    .or(z.literal("")),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  const raw = contentType.includes("application/json")
    ? await request.json()
    : Object.fromEntries(await request.formData());
  const input = RunSchema.safeParse(raw);
  if (!input.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const result = await runAgent(
    session.auth.userId,
    input.data.ticker || undefined,
  );
  if (!result.ok) {
    const status = result.error === "agent_paused" ? 409 : 503;
    return NextResponse.json({ error: result.error }, { status });
  }

  if (!contentType.includes("application/json")) {
    return NextResponse.redirect(
      new URL(`/decisions/${result.value.decisionId}`, request.url),
      { status: 303 },
    );
  }
  return NextResponse.json(result.value, { status: 201 });
}

export const maxDuration = 35;
