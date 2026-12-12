import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import type { z } from "zod";
import {
  endpoints,
  ErrorResponseSchema,
  isClientCommentId,
  isClientLinkId,
  laidTileKind,
  newCluster,
  type ErrorResponse,
} from "@inlay/shared";
import type { InlayRepository } from "../repos/inlayRepository";
import type { AppEnv } from "../types";
import { toOpenApiPath } from "../utils/toOpenApiPath";

const {
  createCluster,
  moveTile,
  deleteTile,
  restoreTile,
  addLink,
  deleteLink,
  addComment,
  updateComment,
  deleteComment,
  addMessage,
} = endpoints;

const error = (description: string) => ({
  description,
  content: { "application/json": { schema: ErrorResponseSchema } },
});

const NOT_STORED =
  " The mock api has no database: it checks and stamps the edit, and the browser keeps it.";

/** The JSON body an edit takes. */
const json = <T extends z.ZodType>(schema: T) => ({
  content: { "application/json": { schema } },
  required: true,
});

/** The edit, stamped, as a JSON response. */
const stamped = <T extends z.ZodType>(schema: T) => ({
  description: "The edit, stamped",
  content: { "application/json": { schema } },
});

const noContent = { description: "Done, no content" };

const routes = {
  createCluster: createRoute({
    method: "post",
    path: toOpenApiPath(createCluster.path),
    tags: ["Edits"],
    summary: "Make a cluster",
    description:
      "Makes a named cluster around tiles, as extruding from a floating tile does: the two become a cluster (spec 04)." +
      NOT_STORED,
    request: { params: createCluster.params, body: json(createCluster.body) },
    responses: {
      201: stamped(createCluster.response),
      400: error("Invalid id or body"),
      404: error("No inlay, or no tile, with that id"),
    },
  }),
  moveTile: createRoute({
    method: "patch",
    path: toOpenApiPath(moveTile.path),
    tags: ["Edits"],
    summary: "Move a tile",
    description:
      "Sets a tile's position in canvas pixels. A cluster move sends one request per tile." +
      NOT_STORED,
    request: { params: moveTile.params, body: json(moveTile.body) },
    responses: {
      200: stamped(moveTile.response),
      400: error("Invalid id or body"),
      404: error("No tile with that id"),
    },
  }),
  deleteTile: createRoute({
    method: "delete",
    path: toOpenApiPath(deleteTile.path),
    tags: ["Edits"],
    summary: "Delete a tile",
    description: "Deletes a stored or laid tile." + NOT_STORED,
    request: { params: deleteTile.params },
    responses: {
      204: noContent,
      400: error("Invalid id or body"),
      404: error("No tile with that id"),
    },
  }),
  restoreTile: createRoute({
    method: "post",
    path: toOpenApiPath(restoreTile.path),
    tags: ["Edits"],
    summary: "Restore a deleted tile",
    description: "Brings back a deleted tile, as undo does." + NOT_STORED,
    request: { params: restoreTile.params },
    responses: {
      204: noContent,
      400: error("Invalid id or body"),
      404: error("No tile with that id"),
    },
  }),
  addLink: createRoute({
    method: "post",
    path: toOpenApiPath(addLink.path),
    tags: ["Edits"],
    summary: "Draw a filament",
    description:
      "Links two different tiles, with the id the client made for the link (so the call can be retried safely)." +
      NOT_STORED,
    request: { params: addLink.params, body: json(addLink.body) },
    responses: {
      201: stamped(addLink.response),
      400: error("Invalid id or body"),
      404: error("No inlay, or no tile, with that id"),
    },
  }),
  deleteLink: createRoute({
    method: "delete",
    path: toOpenApiPath(deleteLink.path),
    tags: ["Edits"],
    summary: "Cut a filament",
    description: "Cuts a seeded or drawn filament." + NOT_STORED,
    request: { params: deleteLink.params },
    responses: {
      204: noContent,
      400: error("Invalid id or body"),
      404: error("No filament with that id"),
    },
  }),
  addComment: createRoute({
    method: "post",
    path: toOpenApiPath(addComment.path),
    tags: ["Edits"],
    summary: "Start a comment thread",
    description: "Pins a thread at a canvas point with its first message." + NOT_STORED,
    request: { params: addComment.params, body: json(addComment.body) },
    responses: {
      201: stamped(addComment.response),
      400: error("Invalid id or body"),
      404: error("No inlay with that id"),
    },
  }),
  updateComment: createRoute({
    method: "patch",
    path: toOpenApiPath(updateComment.path),
    tags: ["Edits"],
    summary: "Resolve or reopen a thread",
    description: "Sets whether the thread is resolved." + NOT_STORED,
    request: { params: updateComment.params, body: json(updateComment.body) },
    responses: {
      200: stamped(updateComment.response),
      400: error("Invalid id or body"),
      404: error("No thread with that id"),
    },
  }),
  deleteComment: createRoute({
    method: "delete",
    path: toOpenApiPath(deleteComment.path),
    tags: ["Edits"],
    summary: "Delete a thread",
    description: "Takes back a thread, as undoing its start does." + NOT_STORED,
    request: { params: deleteComment.params },
    responses: {
      204: noContent,
      400: error("Invalid id or body"),
      404: error("No thread with that id"),
    },
  }),
  addMessage: createRoute({
    method: "post",
    path: toOpenApiPath(addMessage.path),
    tags: ["Edits"],
    summary: "Reply to a thread",
    description: "Adds a message to a thread." + NOT_STORED,
    request: { params: addMessage.params, body: json(addMessage.body) },
    responses: {
      201: stamped(addMessage.response),
      400: error("Invalid id or body"),
      404: error("No thread with that id"),
    },
  }),
};

const notFound = (what: string, id: string, requestId: string): ErrorResponse => ({
  error: { code: "NOT_FOUND", message: `No ${what} with id "${id}"`, requestId },
});

/**
 * Edit endpoints: tiles, filaments and comments. Ids are checked against the stored
 * inlay, or by the pattern the client makes them with (laid tiles, drawn links and new
 * threads), since nothing the browser makes is stored here.
 */
export function editRoutes(repo: InlayRepository) {
  const tileKnown = async (id: string) => laidTileKind(id) !== null || !!(await repo.getTile(id));
  const linkKnown = async (id: string) => isClientLinkId(id) || !!(await repo.getLink(id));
  const commentKnown = async (id: string) => isClientCommentId(id) || !!(await repo.getComment(id));
  const now = () => new Date().toISOString();

  return new OpenAPIHono<AppEnv>()
    .openapi(routes.createCluster, async (c) => {
      const { id } = c.req.valid("param");
      const { name, tileIds } = c.req.valid("json");
      if (!(await repo.getInlayDetail(id)))
        return c.json(notFound("inlay", id, c.get("requestId")), 404);
      for (const tileId of tileIds)
        if (!(await tileKnown(tileId)))
          return c.json(notFound("tile", tileId, c.get("requestId")), 404);
      return c.json(newCluster(name), 201);
    })
    .openapi(routes.moveTile, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await tileKnown(id))) return c.json(notFound("tile", id, c.get("requestId")), 404);
      return c.json({ id, ...c.req.valid("json"), updatedAt: now() }, 200);
    })
    .openapi(routes.deleteTile, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await tileKnown(id))) return c.json(notFound("tile", id, c.get("requestId")), 404);
      return c.body(null, 204);
    })
    .openapi(routes.restoreTile, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await tileKnown(id))) return c.json(notFound("tile", id, c.get("requestId")), 404);
      return c.body(null, 204);
    })
    .openapi(routes.addLink, async (c) => {
      const { id } = c.req.valid("param");
      const link = c.req.valid("json");
      if (!(await repo.getInlayDetail(id)))
        return c.json(notFound("inlay", id, c.get("requestId")), 404);
      for (const end of [link.from, link.to])
        if (!(await tileKnown(end))) return c.json(notFound("tile", end, c.get("requestId")), 404);
      return c.json(link, 201);
    })
    .openapi(routes.deleteLink, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await linkKnown(id))) return c.json(notFound("filament", id, c.get("requestId")), 404);
      return c.body(null, 204);
    })
    .openapi(routes.addComment, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await repo.getInlayDetail(id)))
        return c.json(notFound("inlay", id, c.get("requestId")), 404);
      return c.json(c.req.valid("json"), 201);
    })
    .openapi(routes.updateComment, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await commentKnown(id))) return c.json(notFound("thread", id, c.get("requestId")), 404);
      return c.json({ id, ...c.req.valid("json"), updatedAt: now() }, 200);
    })
    .openapi(routes.deleteComment, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await commentKnown(id))) return c.json(notFound("thread", id, c.get("requestId")), 404);
      return c.body(null, 204);
    })
    .openapi(routes.addMessage, async (c) => {
      const { id } = c.req.valid("param");
      if (!(await commentKnown(id))) return c.json(notFound("thread", id, c.get("requestId")), 404);
      return c.json(c.req.valid("json"), 201);
    });
}
