import { parseCorsOrigins } from "./utils/parseCorsOrigins";

/** All environment-driven settings in one place. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  logLevel: process.env.LOG_LEVEL ?? "info",
  prettyLogs: process.env.NODE_ENV !== "production",
};
