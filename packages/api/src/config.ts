import { parseCorsOrigins } from "./utils/parseCorsOrigins";
import { parseLatencyRange } from "./utils/parseLatencyRange";

/** All environment-driven settings in one place. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  logLevel: process.env.LOG_LEVEL ?? "info",
  mockLatency: parseLatencyRange(process.env.MOCK_LATENCY_MS),
  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== "false",
    /** Requests per minute per client IP. */
    perMinute: 100,
  },
  prettyLogs: process.env.NODE_ENV !== "production",
};
