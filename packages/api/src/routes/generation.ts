import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  endpoints,
  ErrorResponseSchema,
  type ErrorResponse,
  laidTileKind,
  type GenerationJob,
} from "@inlay/shared";
import type { Context } from "hono";
import type { InlayRepository } from "../repos/inlayRepository";
import type { AppEnv } from "../types";
import { decodeJobId, encodeJobId, type JobOutcome, type JobRef } from "../utils/jobId";
import { jobStatusAt } from "../utils/jobStatus";
import { toOpenApiPath } from "../utils/toOpenApiPath";

const { generateTile, getJob } = endpoints;

export type GenerationOptions = {
  /** How long a job takes, start to finish. */
  durationMs: number;
  /** Share of jobs that fail at random (0 to 1). */
  failureRate: number;
  /** Tiles whose first attempt fails; a retry (retryOf) succeeds. */
  failOnFirstAttempt: ReadonlySet<string>;
  /** The image a finished job delivers, by tile id. */
  imageFor: (tileId: string) => string;
  now?: () => number;
  random?: () => number;
};

const errorContent = { "application/json": { schema: ErrorResponseSchema } };

const generateRoute = createRoute({
  method: "post",
  path: toOpenApiPath(generateTile.path),
  summary: "Generate an image tile",
  description:
    "Starts a generation job and returns it queued. Poll GET /api/jobs/{id} for progress. " +
    "To retry a failed job, pass its id as retryOf. Limited to 10 per minute per client.",
  request: {
    params: generateTile.params,
    body: { content: { "application/json": { schema: generateTile.body } }, required: false },
  },
  responses: {
    202: {
      description: "Job started",
      content: { "application/json": { schema: generateTile.response } },
    },
    400: { description: "Not an image tile, or an invalid retryOf", content: errorContent },
    404: { description: "No tile with that id", content: errorContent },
    429: { description: "Too many generation requests", content: errorContent },
  },
});

const getJobRoute = createRoute({
  method: "get",
  path: toOpenApiPath(getJob.path),
  summary: "Get a generation job",
  description: "Status moves queued, refining (progress 0 to 100), then done or failed.",
  request: { params: getJob.params },
  responses: {
    200: { description: "The job", content: { "application/json": { schema: getJob.response } } },
    404: { description: "No job with that id", content: errorContent },
  },
});

function errorBody(c: Context<AppEnv>, code: string, message: string): ErrorResponse {
  return { error: { code, message, requestId: c.get("requestId") } };
}

export function generationRoutes(
  repo: InlayRepository,
  {
    durationMs,
    failureRate,
    failOnFirstAttempt,
    imageFor,
    now = Date.now,
    random = Math.random,
  }: GenerationOptions,
) {
  const toJob = (id: string, ref: JobRef): GenerationJob => {
    const status = jobStatusAt(ref.outcome, now() - ref.startedAt, durationMs);
    return {
      id,
      tileId: ref.tileId,
      ...status,
      ...(status.status === "done" && { imageUrl: imageFor(ref.tileId) }),
    };
  };

  return new OpenAPIHono<AppEnv>()
    .openapi(generateRoute, async (c) => {
      const { id } = c.req.valid("param");
      // The body is optional, so read it leniently; retryOf is checked below.
      const body = (await c.req.json().catch(() => ({}))) as { retryOf?: unknown };

      // Laid tiles aren't stored; their id names their kind.
      const kind = (await repo.getTile(id))?.kind ?? laidTileKind(id);
      if (!kind) return c.json(errorBody(c, "NOT_FOUND", `No tile with id "${id}"`), 404);
      if (kind !== "image") {
        return c.json(
          errorBody(
            c,
            "NOT_AN_IMAGE_TILE",
            `Only image tiles can be generated ("${id}" is a ${kind} tile)`,
          ),
          400,
        );
      }

      let isRetry = false;
      if (body.retryOf !== undefined) {
        const failed = typeof body.retryOf === "string" ? decodeJobId(body.retryOf) : null;
        if (!failed || failed.tileId !== id || failed.outcome !== "fail") {
          return c.json(
            errorBody(c, "INVALID_RETRY", "retryOf must be a failed job for this tile"),
            400,
          );
        }
        isRetry = true;
      }

      const outcome: JobOutcome =
        (failOnFirstAttempt.has(id) && !isRetry) || random() < failureRate ? "fail" : "ok";
      const ref: JobRef = { tileId: id, startedAt: now(), outcome };
      return c.json(toJob(encodeJobId(ref), ref), 202);
    })
    .openapi(getJobRoute, async (c) => {
      const { id } = c.req.valid("param");
      const ref = decodeJobId(id);
      if (!ref) return c.json(errorBody(c, "NOT_FOUND", `No job with id "${id}"`), 404);
      return c.json(toJob(id, ref), 200);
    });
}
