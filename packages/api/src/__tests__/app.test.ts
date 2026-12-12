import {
  ErrorResponseSchema,
  HealthResponseSchema,
  InlayDetailSchema,
  LaidStarterSchema,
  SearchResponseSchema,
  TileSchema,
} from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { InMemoryInlayRepository } from "../repos/inlayRepository";

const app = createApp();

describe("GET /api/health", () => {
  it("returns ok in the shared contract shape", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = HealthResponseSchema.parse(await res.json());
    expect(body.status).toBe("ok");
  });

  it("tags the response with a request id", async () => {
    const res = await app.request("/api/health");
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
  });

  it("allows the local client origin", async () => {
    const res = await app.request("/api/health", {
      headers: { Origin: "http://localhost:5173" },
    });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
  });
});

describe("unknown routes", () => {
  it("return 404 in the shared error shape", async () => {
    const res = await app.request("/api/nope");
    expect(res.status).toBe(404);
    const body = ErrorResponseSchema.parse(await res.json());
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toBeTruthy();
  });
});

describe("API docs", () => {
  it("serves an OpenAPI spec that includes the health route", async () => {
    const res = await app.request("/api/openapi.json");
    expect(res.status).toBe(200);
    const spec = (await res.json()) as { paths: Record<string, unknown> };
    expect(spec.paths).toHaveProperty("/api/health");
    expect(spec.paths).toHaveProperty(["/api/inlays/{id}"]);
  });

  it("serves the Scalar docs page", async () => {
    const res = await app.request("/api/docs");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
  });
});

describe("GET /api/inlays/:id", () => {
  it("returns the inlay with its clusters and tiles", async () => {
    const res = await app.request("/api/inlays/descent");
    expect(res.status).toBe(200);
    const body = InlayDetailSchema.parse(await res.json());
    expect(body.inlay.name).toBe("Descent: concept board");
    expect(body.clusters.map((c) => c.name)).toContain("Act I: The Descent");
    expect(body.tiles.map((t) => t.kind).sort()).toEqual(
      expect.arrayContaining(["deck", "image", "mood", "thought"]),
    );
  });

  it("includes the seeded failure demo tile", async () => {
    const res = await app.request("/api/inlays/descent");
    const body = InlayDetailSchema.parse(await res.json());
    expect(body.tiles.map((t) => t.title)).toContain("Chamber: plate 02 (fails once, retry works)");
  });

  it("returns 404 in the shared error shape for an unknown inlay", async () => {
    const res = await app.request("/api/inlays/nope");
    expect(res.status).toBe(404);
    const body = ErrorResponseSchema.parse(await res.json());
    expect(body.error.code).toBe("NOT_FOUND");
  });

  it("returns 400 with field details for an invalid id", async () => {
    const res = await app.request("/api/inlays/Not_A_Slug");
    expect(res.status).toBe(400);
    const body = ErrorResponseSchema.parse(await res.json());
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toBeTruthy();
  });

  it("reads from the repository it is given", async () => {
    const empty = createApp({ inlayRepo: new InMemoryInlayRepository([]) });
    const res = await empty.request("/api/inlays/descent");
    expect(res.status).toBe(404);
  });
});

describe("GET /api/inlays/:id/search", () => {
  it("returns hits in the shared contract shape, title matches first", async () => {
    const res = await app.request("/api/inlays/descent/search?q=shaft");
    expect(res.status).toBe(200);
    const body = SearchResponseSchema.parse(await res.json());
    expect(body).toMatchObject({ query: "shaft", limit: 20, total: 2 });
    expect(body.tiles.map((t) => t.onTitle)).toEqual([true, false]);
    expect(body.clusters).toEqual([{ clusterId: "act-1", name: null }]);
  });

  it("caps the tiles at limit", async () => {
    const body = SearchResponseSchema.parse(
      await (await app.request("/api/inlays/descent/search?q=a&limit=2")).json(),
    );
    expect(body.tiles).toHaveLength(2);
    expect(body.total).toBeGreaterThan(2);
  });

  it("returns 400 for a blank q or a bad limit, and 404 for an unknown inlay", async () => {
    for (const query of ["q=%20", "q=a&limit=0", "q=a&limit=x"]) {
      const res = await app.request(`/api/inlays/descent/search?${query}`);
      expect(res.status, query).toBe(400);
      expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe("VALIDATION_ERROR");
    }
    expect((await app.request("/api/inlays/nope/search?q=a")).status).toBe(404);
  });
});

describe("POST /api/inlays/:id/tiles", () => {
  const lay = (inlayId: string, body: unknown) =>
    app.request(`/api/inlays/${inlayId}/tiles`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    });

  it("returns the laid tile, centred on the point", async () => {
    const res = await lay("descent", { kind: "deck", x: 400, y: 100 });
    expect(res.status).toBe(201);
    const tile = TileSchema.parse(await res.json());
    expect(tile).toMatchObject({ kind: "deck", title: "Untitled deck", clusterId: null });
    expect(tile.x + tile.w / 2).toBe(400);
  });

  it("returns 400 for an unknown kind or a missing point", async () => {
    expect((await lay("descent", { kind: "comment", x: 0, y: 0 })).status).toBe(400);
    expect((await lay("descent", { kind: "image" })).status).toBe(400);
  });

  it("returns 404 for an unknown inlay", async () => {
    const res = await lay("nope", { kind: "image", x: 0, y: 0 });
    expect(res.status).toBe(404);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/inlays/:id/starters", () => {
  const lay = (inlayId: string, body: unknown) =>
    app.request(`/api/inlays/${inlayId}/starters`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    });

  it("returns the starter cluster and its tiles", async () => {
    const res = await lay("first-run", { starter: "moodboard", x: 0, y: 0 });
    expect(res.status).toBe(201);
    const body = LaidStarterSchema.parse(await res.json());
    expect(body.clusters[0]!.name).toBe("Moodboard & aesthetic deck");
    expect(body.tiles).toHaveLength(4);
  });

  it("returns 400 for an unknown starter and 404 for an unknown inlay", async () => {
    expect((await lay("first-run", { starter: "nope", x: 0, y: 0 })).status).toBe(400);
    expect((await lay("nope", { starter: "story", x: 0, y: 0 })).status).toBe(404);
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After once a client IP is over the limit", async () => {
    const limited = createApp({ rateLimitPerMinute: 2 });
    const ip = { "x-forwarded-for": "203.0.113.7" };
    expect((await limited.request("/api/health", { headers: ip })).status).toBe(200);
    expect((await limited.request("/api/health", { headers: ip })).status).toBe(200);
    const res = await limited.request("/api/health", { headers: ip });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    const body = ErrorResponseSchema.parse(await res.json());
    expect(body.error.code).toBe("RATE_LIMITED");
  });

  it("counts each client IP separately", async () => {
    const limited = createApp({ rateLimitPerMinute: 1 });
    await limited.request("/api/health", { headers: { "x-forwarded-for": "203.0.113.7" } });
    const other = await limited.request("/api/health", {
      headers: { "x-forwarded-for": "198.51.100.2" },
    });
    expect(other.status).toBe(200);
  });
});

describe("mock latency", () => {
  it("delays data routes but not the health check", async () => {
    const slow = createApp({ latency: { min: 60, max: 60 } });
    let start = performance.now();
    await slow.request("/api/inlays/descent");
    expect(performance.now() - start).toBeGreaterThanOrEqual(55);
    start = performance.now();
    await slow.request("/api/health");
    expect(performance.now() - start).toBeLessThan(55);
  });
});
