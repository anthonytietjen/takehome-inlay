import { ErrorResponseSchema, GenerationJobSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

const DURATION = 1000;

function setup(options: { failureRate?: number; random?: () => number } = {}) {
  let time = 1_765_440_000_000;
  const app = createApp({
    generation: { durationMs: DURATION, now: () => time, failureRate: 0, ...options },
  });
  const generate = (tileId: string, body?: object) =>
    app.request(`/api/tiles/${tileId}/generate`, {
      method: "POST",
      ...(body && { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
    });
  const getJob = async (id: string) =>
    GenerationJobSchema.parse(await (await app.request(`/api/jobs/${id}`)).json());
  return { app, generate, getJob, advance: (ms: number) => (time += ms) };
}

describe("POST /api/tiles/:id/generate", () => {
  it("starts a queued job that finishes done", async () => {
    const { generate, getJob, advance } = setup();
    const res = await generate("shaft-mouth-dusk");
    expect(res.status).toBe(202);
    const job = GenerationJobSchema.parse(await res.json());
    expect(job).toMatchObject({ tileId: "shaft-mouth-dusk", status: "queued", progress: 0 });

    advance(600);
    expect(await getJob(job.id)).toMatchObject({ status: "refining", progress: 50 });
    advance(400);
    expect(await getJob(job.id)).toMatchObject({
      status: "done",
      progress: 100,
      imageUrl: "/images/shaft-mouth-dusk.png",
    });
  });

  it("works without a request body", async () => {
    const { generate } = setup();
    expect((await generate("helmet-lamp-cu")).status).toBe(202);
  });

  it("fails the Chamber tile's first attempt, and its retry succeeds", async () => {
    const { generate, getJob, advance } = setup();
    const first = GenerationJobSchema.parse(await (await generate("chamber-plate-02")).json());
    advance(DURATION);
    expect(await getJob(first.id)).toMatchObject({
      status: "failed",
      error: "Generation timed out",
    });

    const retry = await generate("chamber-plate-02", { retryOf: first.id });
    const job = GenerationJobSchema.parse(await retry.json());
    advance(DURATION);
    expect(await getJob(job.id)).toMatchObject({
      status: "done",
      imageUrl: "/images/chamber-figure.png",
    });
  });

  it("rejects a retryOf that isn't a failed job for the tile", async () => {
    const { generate } = setup();
    const ok = GenerationJobSchema.parse(await (await generate("shaft-mouth-dusk")).json());
    for (const retryOf of [ok.id, "not-a-job"]) {
      const res = await generate("shaft-mouth-dusk", { retryOf });
      expect(res.status).toBe(400);
      expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe("INVALID_RETRY");
    }
  });

  it("fails jobs at random at the configured rate", async () => {
    const { generate, getJob, advance } = setup({ failureRate: 0.5, random: () => 0.4 });
    const job = GenerationJobSchema.parse(await (await generate("shaft-mouth-dusk")).json());
    advance(DURATION);
    expect((await getJob(job.id)).status).toBe("failed");
  });

  it("only generates image tiles", async () => {
    const { generate } = setup();
    const res = await generate("act-1-beats");
    expect(res.status).toBe(400);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe("NOT_AN_IMAGE_TILE");
  });

  it("generates a laid image tile, which isn't stored, from its id", async () => {
    const { generate } = setup();
    expect((await generate("new-image-abc123")).status).toBe(202);
    const res = await generate("new-thought-abc123");
    expect(res.status).toBe(400);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe("NOT_AN_IMAGE_TILE");
  });

  it("returns 404 for an unknown tile or job", async () => {
    const { app, generate } = setup();
    expect((await generate("nope")).status).toBe(404);
    expect((await app.request("/api/jobs/not-a-job")).status).toBe(404);
  });

  it("limits generation separately from other requests", async () => {
    const app = createApp({ generateLimitPerMinute: 1 });
    const post = () =>
      app.request("/api/tiles/shaft-mouth-dusk/generate", {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.7" },
      });
    expect((await post()).status).toBe(202);
    const limited = await post();
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    const other = await app.request("/api/inlays/descent", {
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    expect(other.status).toBe(200);
  });
});
