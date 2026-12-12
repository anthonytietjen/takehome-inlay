import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  endpoints,
  ErrorResponseSchema,
  newStarter,
  newTile,
  type ErrorResponse,
} from "@inlay/shared";
import type { InlayRepository } from "../repos/inlayRepository";
import type { AppEnv } from "../types";
import { toOpenApiPath } from "../utils/toOpenApiPath";

const { getInlay, layStarter, layTile } = endpoints;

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

const layTileRoute = createRoute({
  method: "post",
  path: toOpenApiPath(layTile.path),
  summary: "Lay a tile",
  description:
    "Lays a new tile of the given kind, centred on a canvas point, with the kind's default " +
    "title and size. The mock api has no database: it validates and stamps the tile, and the " +
    "client keeps it. Laid image tiles can be generated like seeded ones.",
  request: {
    params: layTile.params,
    body: { content: { "application/json": { schema: layTile.body } }, required: true },
  },
  responses: {
    201: {
      description: "The laid tile",
      content: { "application/json": { schema: layTile.response } },
    },
    400: {
      description: "Invalid inlay id or body",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
    404: {
      description: "No inlay with that id",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

const layStarterRoute = createRoute({
  method: "post",
  path: toOpenApiPath(layStarter.path),
  summary: "Lay a starter cluster",
  description:
    "Lays one of the first-run presets (story, moodboard or freeform) as a named cluster of " +
    "tiles, centred on a canvas point. Like laid tiles, it isn't stored: the client keeps it.",
  request: {
    params: layStarter.params,
    body: { content: { "application/json": { schema: layStarter.body } }, required: true },
  },
  responses: {
    201: {
      description: "The cluster and its tiles",
      content: { "application/json": { schema: layStarter.response } },
    },
    400: {
      description: "Invalid inlay id or body",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
    404: {
      description: "No inlay with that id",
      content: { "application/json": { schema: ErrorResponseSchema } },
    },
  },
});

const notFound = (id: string, requestId: string): ErrorResponse => ({
  error: { code: "NOT_FOUND", message: `No inlay with id "${id}"`, requestId },
});

export function inlayRoutes(repo: InlayRepository) {
  return new OpenAPIHono<AppEnv>()
    .openapi(getInlayRoute, async (c) => {
      const { id } = c.req.valid("param");
      const detail = await repo.getInlayDetail(id);
      if (!detail) return c.json(notFound(id, c.get("requestId")), 404);
      return c.json(detail, 200);
    })
    .openapi(layTileRoute, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await repo.getInlayDetail(id))) return c.json(notFound(id, c.get("requestId")), 404);
      return c.json(newTile(c.req.valid("json")), 201);
    })
    .openapi(layStarterRoute, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await repo.getInlayDetail(id))) return c.json(notFound(id, c.get("requestId")), 404);
      return c.json(newStarter(c.req.valid("json")), 201);
    });
}
