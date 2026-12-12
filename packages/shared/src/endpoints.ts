import { z } from "zod";
import {
  ClusterSchema,
  CommentMessageSchema,
  CommentSchema,
  GenerateRequestSchema,
  GenerationJobSchema,
  IdSchema,
  InlayDetailSchema,
  LaidStarterSchema,
  LayStarterRequestSchema,
  LayTileRequestSchema,
  LinkSchema,
  TileSchema,
} from "./domain";
import { HealthResponseSchema } from "./schemas";
import { SearchQuerySchema, SearchResponseSchema } from "./search";
import {
  CreateClusterRequestSchema,
  CommentRequestSchema,
  CommentStateSchema,
  LinkRequestSchema,
  MessageRequestSchema,
  MoveTileRequestSchema,
  NoContentSchema,
  TilePlacementSchema,
  UpdateCommentRequestSchema,
} from "./edits";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** One api endpoint: where it lives, its path params and what it returns. Used by client and api. */
export type Endpoint<
  TResponse extends z.ZodType = z.ZodType,
  TParams extends z.ZodType | undefined = z.ZodType | undefined,
> = {
  method: HttpMethod;
  /** Express-style path, e.g. "/api/inlays/:id". */
  path: string;
  params?: TParams;
  /** Query string params, validated like the body. */
  query?: z.ZodType;
  /** JSON request body, for POST and PATCH. */
  body?: z.ZodType;
  response: TResponse;
};

/** The api contract. The api implements these routes; the client calls them. */
export const endpoints = {
  health: {
    method: "GET",
    path: "/api/health",
    response: HealthResponseSchema,
  },
  getInlay: {
    method: "GET",
    path: "/api/inlays/:id",
    params: z.object({ id: IdSchema }),
    response: InlayDetailSchema,
  },
  searchInlay: {
    method: "GET",
    path: "/api/inlays/:id/search",
    params: z.object({ id: IdSchema }),
    query: SearchQuerySchema,
    response: SearchResponseSchema,
  },
  layTile: {
    method: "POST",
    path: "/api/inlays/:id/tiles",
    params: z.object({ id: IdSchema }),
    body: LayTileRequestSchema,
    response: TileSchema,
  },
  layStarter: {
    method: "POST",
    path: "/api/inlays/:id/starters",
    params: z.object({ id: IdSchema }),
    body: LayStarterRequestSchema,
    response: LaidStarterSchema,
  },
  generateTile: {
    method: "POST",
    path: "/api/tiles/:id/generate",
    params: z.object({ id: IdSchema }),
    body: GenerateRequestSchema,
    response: GenerationJobSchema,
  },
  getJob: {
    method: "GET",
    path: "/api/jobs/:id",
    params: z.object({ id: IdSchema }),
    response: GenerationJobSchema,
  },
  createCluster: {
    method: "POST",
    path: "/api/inlays/:id/clusters",
    params: z.object({ id: IdSchema }),
    body: CreateClusterRequestSchema,
    response: ClusterSchema,
  },
  moveTile: {
    method: "PATCH",
    path: "/api/tiles/:id",
    params: z.object({ id: IdSchema }),
    body: MoveTileRequestSchema,
    response: TilePlacementSchema,
  },
  deleteTile: {
    method: "DELETE",
    path: "/api/tiles/:id",
    params: z.object({ id: IdSchema }),
    response: NoContentSchema,
  },
  restoreTile: {
    method: "POST",
    path: "/api/tiles/:id/restore",
    params: z.object({ id: IdSchema }),
    response: NoContentSchema,
  },
  addLink: {
    method: "POST",
    path: "/api/inlays/:id/links",
    params: z.object({ id: IdSchema }),
    body: LinkRequestSchema,
    response: LinkSchema,
  },
  deleteLink: {
    method: "DELETE",
    path: "/api/links/:id",
    params: z.object({ id: IdSchema }),
    response: NoContentSchema,
  },
  addComment: {
    method: "POST",
    path: "/api/inlays/:id/comments",
    params: z.object({ id: IdSchema }),
    body: CommentRequestSchema,
    response: CommentSchema,
  },
  updateComment: {
    method: "PATCH",
    path: "/api/comments/:id",
    params: z.object({ id: IdSchema }),
    body: UpdateCommentRequestSchema,
    response: CommentStateSchema,
  },
  deleteComment: {
    method: "DELETE",
    path: "/api/comments/:id",
    params: z.object({ id: IdSchema }),
    response: NoContentSchema,
  },
  addMessage: {
    method: "POST",
    path: "/api/comments/:id/messages",
    params: z.object({ id: IdSchema }),
    body: MessageRequestSchema,
    response: CommentMessageSchema,
  },
} as const satisfies Record<string, Endpoint>;
