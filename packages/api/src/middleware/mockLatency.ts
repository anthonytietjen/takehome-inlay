import type { MiddlewareHandler } from "hono";
import { pickLatency, type LatencyRange } from "../utils/parseLatencyRange";

/** Delays each response by a random time in the range, to mimic a slow backend. */
export function mockLatency(range: LatencyRange): MiddlewareHandler {
  return async (_c, next) => {
    const ms = pickLatency(range);
    if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
    await next();
  };
}
