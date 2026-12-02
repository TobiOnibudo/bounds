import "server-only";

import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";

import {
  ProposalSchema,
  ProposalWireSchema,
  type Proposal,
} from "@/domain/decision";
import { type Result } from "@/domain/result";
import type { Mandate } from "@/domain/types";
import { MODEL_TIMEOUT_MS } from "@/lib/config";
import { getServerEnv } from "@/lib/env";

export interface ModelHolding {
  ticker: string;
  quantity: string;
  priceCents: number;
  weightBps: number;
}

export interface ProposalInput {
  holdings: ModelHolding[];
  cashCents: number;
  mandate: Mandate;
  targetTicker?: string;
  requestedTrade?: {
    quantity?: number;
    targetPrice?: number;
  };
}

export interface ProposalResult {
  proposal: Proposal;
  model: string;
}

export type ProposalError =
  "invalid_model_output" | "model_refusal" | "model_unavailable";

const SystemPrompt = `You propose one hypothetical portfolio action for a shadow-mode investing demo.
Use only the portfolio and mandate data supplied by the user. You have no real-time market data or external research.
Consider buy, sell, hold, and doing nothing explicitly. State what you do not know.
Never claim certainty or investment performance. A deterministic policy engine—not you—calculates and authorizes any simulated trade.
Return evidence only when it is directly present in the supplied input. Include "Do nothing" in alternatives considered.`;

const StrictWireSchema = ProposalWireSchema;
type WireProposal = z.infer<typeof StrictWireSchema>;

function hasRefusal(response: OpenAI.Responses.Response): boolean {
  return response.output.some(
    (item) =>
      item.type === "message" &&
      item.content.some((content) => content.type === "refusal"),
  );
}

async function generate(
  input: ProposalInput,
): Promise<Result<ProposalResult, ProposalError>> {
  try {
    const env = getServerEnv();
    const client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      timeout: MODEL_TIMEOUT_MS,
      maxRetries: 0,
    });
    const response = await client.responses.parse({
      model: env.OPENAI_MODEL,
      store: false,
      input: [
        { role: "system", content: SystemPrompt },
        { role: "user", content: JSON.stringify(input) },
      ],
      text: {
        format: zodTextFormat(StrictWireSchema, "trade_proposal"),
      },
    });

    if (hasRefusal(response)) return { ok: false, error: "model_refusal" };
    if (response.status !== "completed" || !response.output_parsed) {
      return { ok: false, error: "invalid_model_output" };
    }
    const strict = ProposalSchema.safeParse(
      response.output_parsed as WireProposal,
    );
    if (!strict.success) {
      console.error("OpenAI proposal failed Bounds validation", {
        issues: strict.error.issues.map((issue) => ({
          code: issue.code,
          message: issue.message,
          path: issue.path,
        })),
      });
      return { ok: false, error: "invalid_model_output" };
    }
    return {
      ok: true,
      value: { proposal: strict.data, model: response.model },
    };
  } catch (error) {
    console.error("OpenAI proposal request failed", {
      code: error instanceof OpenAI.APIError ? error.code : undefined,
      name: error instanceof Error ? error.name : "unknown",
      status: error instanceof OpenAI.APIError ? error.status : undefined,
      message: error instanceof Error ? error.message : "unknown error",
    });
    if (error instanceof OpenAI.APIError && error.status === 400) {
      return { ok: false, error: "invalid_model_output" };
    }
    return { ok: false, error: "model_unavailable" };
  }
}

export async function proposeTrade(
  input: ProposalInput,
): Promise<Result<ProposalResult, ProposalError>> {
  const first = await generate(input);
  if (first.ok || first.error === "model_refusal") return first;
  return generate(input);
}
