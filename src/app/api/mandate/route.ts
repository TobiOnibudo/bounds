import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { getActiveMandate, saveMandate } from "@/server/db/mandates";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }
  return NextResponse.json(await getActiveMandate(session.auth.userId));
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session.auth) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }
  try {
    const mandate = await saveMandate(
      session.auth.userId,
      await request.json(),
    );
    return NextResponse.json(mandate, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "invalid_mandate", issues: error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
