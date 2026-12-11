import type { z } from "zod";
import { HealthResponseSchema } from "./schemas";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** One api endpoint: where it lives and what it returns. Used by both client and api. */
export type Endpoint<TResponse extends z.ZodType = z.ZodType> = {
  method: HttpMethod;
  path: string;
  response: TResponse;
};

/** The api contract. The api implements these routes; the client calls them. */
export const endpoints = {
  health: {
    method: "GET",
    path: "/api/health",
    response: HealthResponseSchema,
  },
} as const satisfies Record<string, Endpoint>;
