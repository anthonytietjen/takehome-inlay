import { OpenAPIHono } from "@hono/zod-openapi";
import type { ErrorResponse } from "@inlay/shared";
import { Scalar } from "@scalar/hono-api-reference";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { config } from "./config";
import { seedInlays } from "./data/seed";
import { logger } from "./logger";
import { InMemoryInlayRepository, type InlayRepository } from "./repos/inlayRepository";
import { healthRoutes } from "./routes/health";
import { inlayRoutes } from "./routes/inlays";
import type { AppEnv } from "./types";

export type AppDependencies = {
  inlayRepo?: InlayRepository;
};

/**
 * Builds the Hono app without starting a server, so the same app runs under
 * Node locally (server.ts), in tests (app.request) and on Vercel.
 * Dependencies can be passed in, so tests can use their own data.
 */
export function createApp({
  inlayRepo = new InMemoryInlayRepository(seedInlays),
}: AppDependencies = {}) {
  const app = new OpenAPIHono<AppEnv>({
    // Invalid requests get the shared error shape instead of Zod's default response.
    defaultHook: (result, c) => {
      if (!result.success) {
        const body: ErrorResponse = {
          error: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            requestId: c.get("requestId"),
            details: result.error.issues,
          },
        };
        return c.json(body, 400);
      }
    },
  });

  app.use(requestId());
  app.use(cors({ origin: config.corsOrigins }));

  // One structured log line per request, tagged with the request id.
  app.use(async (c, next) => {
    const start = performance.now();
    await next();
    logger.info({
      reqId: c.get("requestId"),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      ms: Math.round(performance.now() - start),
    });
  });

  app.route("/", healthRoutes);
  app.route("/", inlayRoutes(inlayRepo));

  app.doc31("/api/openapi.json", {
    openapi: "3.1.0",
    info: { title: "Inlay API", version: "0.1.0" },
  });
  app.get("/api/docs", Scalar({ url: "/api/openapi.json", pageTitle: "Inlay API" }));

  app.notFound((c) => {
    const body: ErrorResponse = {
      error: { code: "NOT_FOUND", message: "Not found", requestId: c.get("requestId") },
    };
    return c.json(body, 404);
  });

  app.onError((err, c) => {
    const reqId = c.get("requestId");
    logger.error({ reqId, err }, "Unhandled error");
    const body: ErrorResponse = {
      error: { code: "INTERNAL_ERROR", message: "Something went wrong", requestId: reqId },
    };
    return c.json(body, 500);
  });

  return app;
}
