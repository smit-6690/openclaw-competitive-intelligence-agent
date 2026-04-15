import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const moduleDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(moduleDir, "../../../../.env");

// Load root .env first, then allow local process environment to take precedence.
dotenv.config({ path: rootEnvPath });
dotenv.config();

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional()
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  LLM_PROVIDER: z.enum(["adapter", "openai"]).default("adapter"),
  OPENAI_API_KEY: optionalNonEmptyString,
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  ANTHROPIC_API_KEY: optionalNonEmptyString,
  OPENROUTER_API_KEY: optionalNonEmptyString,
  SEARCH_PROVIDER: z.enum(["tavily", "serpapi"]).default("tavily"),
  TAVILY_API_KEY: optionalNonEmptyString,
  SERPAPI_API_KEY: optionalNonEmptyString,
  PLAYWRIGHT_HEADLESS: optionalNonEmptyString
});

export const env = envSchema.parse(process.env);
