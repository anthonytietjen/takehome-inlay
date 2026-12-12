import { z } from "zod";
import {
  GenerateRequestSchema,
  GenerationJobSchema,
  IdSchema,
  InlayDetailSchema,
  LaidStarterSchema,
  LayStarterRequestSchema,
  LayTileRequestSchema,
  TileSchema,
} from "./domain";
import { HealthResponseSchema } from "./schemas";
import { SearchQuerySchema, SearchResponseSchema } from "./search";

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
} as const satisfies Record<string, Endpoint>;
