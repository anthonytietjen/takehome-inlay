import { ErrorResponseSchema, HealthResponseSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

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
  });

  it("serves the Scalar docs page", async () => {
    const res = await app.request("/api/docs");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
  });
});
