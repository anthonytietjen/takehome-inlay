import { expect, test } from "@playwright/test";
import { apiUrl } from "./apiUrl";

test.describe("GET /api/inlays/:id", () => {
  test("returns the seeded Descent inlay", async ({ request }) => {
    const res = await request.get(`${apiUrl}/api/inlays/descent`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.inlay.name).toBe("Descent: concept board");
    expect(body.clusters).toEqual([{ id: "act-1", name: "Act I: The Descent" }]);
    const kinds = new Set(body.tiles.map((t: { kind: string }) => t.kind));
    expect([...kinds].sort()).toEqual(["deck", "image", "mood", "thought"]);
  });

  test("returns 404 in the shared error shape", async ({ request }) => {
    const res = await request.get(`${apiUrl}/api/inlays/nope`);
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toBeTruthy();
  });

  test("returns 400 for an invalid id", async ({ request }) => {
    const res = await request.get(`${apiUrl}/api/inlays/Not_A_Slug`);
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  test("is listed in the OpenAPI spec", async ({ request }) => {
    const res = await request.get(`${apiUrl}/api/openapi.json`);
    expect(Object.keys((await res.json()).paths)).toContain("/api/inlays/{id}");
  });
});
