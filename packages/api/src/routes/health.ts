import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { endpoints, type HealthResponse } from "@inlay/shared";
import type { AppEnv } from "../types";

const route = createRoute({
  method: "get",
  path: endpoints.health.path,
  summary: "Health check",
  description: "Confirms the client can reach the api.",
  responses: {
    200: {
      description: "The api is up",
      content: { "application/json": { schema: endpoints.health.response } },
    },
  },
});

export const healthRoutes = new OpenAPIHono<AppEnv>().openapi(route, (c) => {
  const body: HealthResponse = {
    status: "ok",
    message: "Hello from the Inlay api",
    time: new Date().toISOString(),
  };
  return c.json(body, 200);
});
