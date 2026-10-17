import { z } from "zod";

import { DEFAULT_DATA_FRESHNESS_MINUTES } from "@/lib/config";

const ServerEnvSchema = z.object({
  SNAPTRADE_OAUTH_CLIENT_ID: z.string().min(1),
  SNAPTRADE_OAUTH_CLIENT_SECRET: z.string().min(1),
  SNAPTRADE_OAUTH_REDIRECT_URI: z.url(),
  SESSION_SECRET: z.string().min(32),
  DATABASE_URL: z.url(),
  DATABASE_URL_UNPOOLED: z.url(),
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL: z.string().min(1),
  DATA_FRESHNESS_MAX_MINUTES: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_DATA_FRESHNESS_MINUTES),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export function parseServerEnv(
  source: Record<string, string | undefined>,
): ServerEnv {
  const result = ServerEnvSchema.safeParse(source);

  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean)
      .join(", ");
    throw new Error(`Invalid server environment variables: ${fields}`);
  }

  return result.data;
}
