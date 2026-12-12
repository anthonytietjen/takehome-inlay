import { endpoints } from "@inlay/shared";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server, healthUrl } from "../../test/server";
import { ApiError, buildUrl, call, fillPath, queryString } from "../apiClient";

describe("queryString", () => {
  it("encodes params, or is empty for none", () => {
    expect(queryString({ q: "dust & beam", limit: 20 })).toBe("?q=dust+%26+beam&limit=20");
    expect(queryString({})).toBe("");
    expect(queryString()).toBe("");
  });
});

describe("call with a query", () => {
  it("sends the query string and parses the response", async () => {
    const body = await call(endpoints.searchInlay, {
      params: { id: "test" },
      query: { q: "wide", limit: 5 },
    });
    expect(body).toMatchObject({ query: "wide", limit: 5, total: 1 });
  });
});

describe("buildUrl", () => {
  it("joins base and path", () => {
    expect(buildUrl("http://localhost:3000", "/api/health")).toBe(
      "http://localhost:3000/api/health",
    );
  });

  it("drops trailing slashes from the base", () => {
    expect(buildUrl("https://inlay.app//", "/api/health")).toBe("https://inlay.app/api/health");
  });

  it("supports an empty base for same-origin calls", () => {
    expect(buildUrl("", "/api/health")).toBe("/api/health");
  });
});

describe("fillPath", () => {
  it("fills each param", () => {
    expect(fillPath("/api/inlays/:id/tiles/:tileId", { id: "descent", tileId: "t-1" })).toBe(
      "/api/inlays/descent/tiles/t-1",
    );
  });

  it("encodes values", () => {
    expect(fillPath("/api/inlays/:id", { id: "a/b" })).toBe("/api/inlays/a%2Fb");
  });

  it("leaves paths without params unchanged", () => {
    expect(fillPath("/api/health")).toBe("/api/health");
  });

  it("throws when a param is missing", () => {
    expect(() => fillPath("/api/inlays/:id")).toThrow('Missing path param "id"');
  });
});

describe("call", () => {
  it("returns the parsed response", async () => {
    const body = await call(endpoints.health);
    expect(body.status).toBe("ok");
  });

  it("throws an ApiError with the shared error details", async () => {
    server.use(
      http.get(healthUrl, () =>
        HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "Not found", requestId: "req-1" } },
          { status: 404 },
        ),
      ),
    );
    await expect(call(endpoints.health)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      requestId: "req-1",
    });
  });

  it("handles errors that don't match the shared shape", async () => {
    server.use(http.get(healthUrl, () => new HttpResponse("oops", { status: 502 })));
    await expect(call(endpoints.health)).rejects.toMatchObject({
      status: 502,
      code: "UNKNOWN_ERROR",
    });
  });

  it("rejects a response that breaks the contract", async () => {
    server.use(http.get(healthUrl, () => HttpResponse.json({ status: "maybe" })));
    await expect(call(endpoints.health)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("reports a network failure", async () => {
    server.use(http.get(healthUrl, () => HttpResponse.error()));
    const error = await call(endpoints.health).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});
