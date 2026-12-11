import type { ErrorResponse } from "@inlay/shared";
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types";
import { createFixedWindowLimiter } from "../utils/fixedWindowLimiter";
import { getClientIp } from "../utils/getClientIp";

/** Limits requests per client IP. Over the limit: 429 with Retry-After, in the shared error shape. */
export function rateLimit({
  limit,
  windowMs = 60_000,
}: {
  limit: number;
  windowMs?: number;
}): MiddlewareHandler<AppEnv> {
  const check = createFixedWindowLimiter({ limit, windowMs });
  return async (c, next) => {
    const result = check(getClientIp(c.req.header("x-forwarded-for")));
    if (!result.allowed) {
      c.header("Retry-After", String(result.retryAfterSeconds));
      const body: ErrorResponse = {
        error: {
          code: "RATE_LIMITED",
          message: `Too many requests. Try again in ${result.retryAfterSeconds}s.`,
          requestId: c.get("requestId"),
        },
      };
      return c.json(body, 429);
    }
    c.header("RateLimit-Remaining", String(result.remaining));
    await next();
  };
}
