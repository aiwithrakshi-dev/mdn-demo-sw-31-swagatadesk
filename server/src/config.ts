// Design and developed by https://www.mydesignnexus.in/
import { z } from "zod";
import pino from "pino";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  SESSION_SECRET: z.string().min(8).default("swagata-desk-dev-session-secret-change-in-prod"),
  APP_URL: z.string().default("http://localhost:3000"),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
  AI_PROVIDER: z.enum(["rules", "llm"]).default("rules"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Kolkata"),
  DATABASE_URL: z.string().optional(),
});

export const config = envSchema.parse(process.env);

export const logger = pino({
  level: config.NODE_ENV === "test" ? "silent" : "info",
});
