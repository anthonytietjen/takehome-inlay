import { parseCorsOrigins } from "./utils/parseCorsOrigins";
import { parseLatencyRange } from "./utils/parseLatencyRange";

/** All environment-driven settings in one place. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  logLevel: process.env.LOG_LEVEL ?? "info",
  mockLatency: parseLatencyRange(process.env.MOCK_LATENCY_MS),
  /** How long a generation job takes, start to finish. */
  generationMs: Number(process.env.MOCK_GENERATION_MS ?? 4000),
  /** Share of generation jobs that fail at random (0 to 1). */
  failureRate: Number(process.env.MOCK_FAILURE_RATE ?? 0),
  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== "false",
    /** Requests per minute per client IP. */
    perMinute: 100,
    /** Generation requests per minute per client IP. */
    generatePerMinute: 10,
  },
  prettyLogs: process.env.NODE_ENV !== "production",
};
