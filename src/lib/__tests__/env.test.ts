import { describe, expect, it } from "vitest";

import { parseServerEnv } from "@/lib/env-schema";

const validEnv = {
  SNAPTRADE_OAUTH_CLIENT_ID: "client-id",
  SNAPTRADE_OAUTH_CLIENT_SECRET: "client-secret",
  SNAPTRADE_OAUTH_REDIRECT_URI:
    "http://127.0.0.1:3000/oauth/snaptrade/callback",
  SESSION_SECRET: "a-secure-session-secret-at-least-32-chars",
  DATABASE_URL: "postgresql://user:password@example.com/database",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@example.com/database",
  OPENAI_API_KEY: "test-key",
  OPENAI_MODEL: "test-model",
};

describe("server environment", () => {
  it("parses valid values and applies the freshness default", () => {
    expect(parseServerEnv(validEnv).DATA_FRESHNESS_MAX_MINUTES).toBe(15);
  });

  it("rejects missing and unsafe configuration", () => {
    expect(() =>
      parseServerEnv({ ...validEnv, SESSION_SECRET: "too-short" }),
    ).toThrow("SESSION_SECRET");
  });
});
