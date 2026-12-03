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
import type { portfolioObservations } from "@/domain/portfolio-observations";
import type { MarketResearch } from "@/domain/research";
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
  portfolioReview: ReturnType<typeof portfolioObservations>;
  research?: MarketResearch;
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

const SystemPrompt = `You suggest one optional hypothetical portfolio adjustment using account allocation and the user's rules.
Use only the supplied holdings, cash, rules, computed portfolioReview observations, and dated research findings with their source links. Do not invent additional market facts. Research includes the user's chosen sector and question; address them explicitly.
First examine the computed observations. Explain specific concentrations, cash reserve shortfalls, or rule conflicts with numbers from the input. Treat these account facts as evidence; do not say no evidence exists when these facts are available.
When an adjustment can address an observed issue or the cited research supports an idea, consider it explicitly and explain its tradeoffs. Use only tickers with supplied USD prices from holdings or research.prices. If the research identifies other companies, name them only as alternatives to investigate until usable prices are available. Respect permitted actions, exclusions, cash, position caps, and order limits. Do not invent a trade simply to return a buy or sell.
Use hold only when supplied account facts support leaving the allocation unchanged. Explain those facts in evidenceFor. Missing research alone is not evidence for hold.
Use none when available inputs cannot support a conclusion, list the specific missing information, and explain the next useful input. Do not describe insufficient information as a recommendation to hold.
Distinguish rule fit from investment merit. Never claim a trade is safe, profitable, or guaranteed. A separate check compares the idea with the user's rules and calculates its possible impact; no orders are executed.
If research is unavailable, be explicit and base any allocation observation only on supplied account facts. Do not claim that market research occurred. Missing research alone must not become a hold recommendation.
Write every output in everyday language. Say rules, trade value, cash left and portfolio update; avoid terms like deterministic, mandate, notional, basis points, shadow mode or policy engine.
State relevant uncertainty without generic filler. Include "Do nothing" in alternatives considered.`;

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
      value: {
        proposal:
          strict.data.action === "hold" && strict.data.evidenceFor.length === 0
            ? {
                ...strict.data,
                action: "none",
                ticker: null,
                suggestedNotional: null,
              }
            : strict.data,
        model: response.model,
      },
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
