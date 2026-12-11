import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { endpoints, ErrorResponseSchema, type ErrorResponse } from "@inlay/shared";
import type { InlayRepository } from "../repos/inlayRepository";
import type { AppEnv } from "../types";
import { toOpenApiPath } from "../utils/toOpenApiPath";

const { getInlay } = endpoints;

const getInlayRoute = createRoute({
  method: "get",
  path: toOpenApiPath(getInlay.path),
  summary: "Get an inlay",
  description: "Returns an inlay with all of its clusters and tiles, ready for the canvas to draw.",
  request: { params: getInlay.params },
  responses: {
    200: {
      description: "The inlay",
      content: { "application/json": { schema: getInlay.response } },
    },
    400: {
      description: "Invalid inlay id",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
    404: {
      description: "No inlay with that id",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

export function inlayRoutes(repo: InlayRepository) {
  return new OpenAPIHono<AppEnv>().openapi(getInlayRoute, async (c) => {
    const { id } = c.req.valid("param");
    const detail = await repo.getInlayDetail(id);
    if (!detail) {
      const body: ErrorResponse = {
        error: {
          code: "NOT_FOUND",
          message: `No inlay with id "${id}"`,
          requestId: c.get("requestId"),
        },
      };
      return c.json(body, 404);
    }
    return c.json(detail, 200);
  });
}
