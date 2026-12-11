import { pino } from "pino";
import { config } from "./config";

/** Structured JSON logs in production, readable output in development. */
export const logger = pino({
  level: config.logLevel,
  ...(config.prettyLogs && {
    transport: { target: "pino-pretty", options: { colorize: true } },
  }),
});
