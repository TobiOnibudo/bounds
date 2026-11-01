import { NextResponse } from "next/server";
import { z } from "zod";

import { getServerEnv } from "@/lib/env";
import { runAgent } from "@/server/agent/run-agent";
import { getSession } from "@/server/session";

const RunSchema = z
  .object({
    reviewType: z.enum(["portfolio", "trade"]).optional(),
    action: z.enum(["buy", "sell"]).optional(),
    ticker: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9.-]{0,9}$/)
      .optional()
      .or(z.literal("")),
    quantity: z.coerce.number().positive().optional().or(z.literal("")),
    targetPrice: z.coerce.number().positive().optional().or(z.literal("")),
  })
  .superRefine((input, context) => {
    if ((input.quantity || input.targetPrice) && !input.ticker) {
      context.addIssue({
        code: "custom",
        path: ["ticker"],
        message:
          "A ticker is required when quantity or target price is provided.",
      });
    }
    if (
      input.reviewType === "trade" &&
      (!input.ticker || !input.action || !input.quantity || !input.targetPrice)
    ) {
      context.addIssue({
        code: "custom",
        path: ["ticker"],
        message: "Action, ticker, shares, and price are required.",
      });
    }
  });

function appUrl(path: string): URL {
  return new URL(
    path,
    new URL(getServerEnv().SNAPTRADE_OAUTH_REDIRECT_URI).origin,
  );
}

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

  const result = await runAgent(session.auth.userId, {
    ticker: input.data.ticker || undefined,
    action: input.data.action,
    quantity:
      typeof input.data.quantity === "number" ? input.data.quantity : undefined,
    targetPrice:
      typeof input.data.targetPrice === "number"
        ? input.data.targetPrice
        : undefined,
  });
  if (!result.ok) {
    const status =
      result.error === "agent_paused"
        ? 409
        : result.error === "mandate_missing"
          ? 422
          : result.error === "portfolio_incomplete"
            ? 422
            : 503;
    const messages = {
      agent_paused:
        "The agent is paused. Resume it before running a new review.",
      mandate_missing:
        "Decision rules could not be created. Open Rules and save them before trying again.",
      portfolio_unavailable:
        "Bounds could not refresh the connected portfolio. Check the SnapTrade connection and try again.",
      portfolio_incomplete:
        "The portfolio is missing cash or pricing data needed for a safe review.",
      persistence_failed:
        "The review could not be saved. Check the local database and try again.",
    } as const;
    const payload = { error: result.error, message: messages[result.error] };
    if (!contentType.includes("application/json")) {
      const location = appUrl("/portfolio");
      location.searchParams.set("agent_error", result.error);
      return NextResponse.redirect(location, { status: 303 });
    }
    return NextResponse.json(payload, { status });
  }

  if (!contentType.includes("application/json")) {
    return NextResponse.redirect(
      appUrl(`/decisions/${result.value.decisionId}`),
      { status: 303 },
    );
  }
  return NextResponse.json(result.value, { status: 201 });
}

export const maxDuration = 75;
