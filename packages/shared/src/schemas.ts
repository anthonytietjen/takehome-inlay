import { z } from "zod";

/** Response of GET /api/health: proves the client can reach the api. */
export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  message: z.string(),
  time: z.string().datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

/** The one error shape for all api errors. */
export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.unknown().optional(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
