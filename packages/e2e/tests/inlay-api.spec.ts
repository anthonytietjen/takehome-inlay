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

test.describe("GET /api/inlays/:id/search", () => {
  const search = (query: string) => `${apiUrl}/api/inlays/descent/search?${query}`;

  test("finds tiles and clusters, title matches first", async ({ request }) => {
    const res = await request.get(search("q=shaft"));
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.query).toBe("shaft");
    expect(body.total).toBe(2);
    expect(body.tiles.map((t: { tileId: string }) => t.tileId)).toEqual([
      "shaft-mouth-dusk",
      "act-1-beats",
    ]);
    expect(body.tiles[0]).toMatchObject({ onTitle: true, text: { match: "Shaft" } });
    expect(body.tiles[1]).toMatchObject({ onTitle: false, where: "line 1" });
    expect(body.clusters).toEqual([{ clusterId: "act-1", name: null }]);
  });

  test("limit caps the tiles but total counts them all", async ({ request }) => {
    const body = await (await request.get(search("q=shaft&limit=1"))).json();
    expect(body.tiles).toHaveLength(1);
    expect(body.total).toBe(2);
    expect(body.limit).toBe(1);
  });

  test("returns 400 for a missing query or a bad limit", async ({ request }) => {
    for (const query of ["", "q=", "q=shaft&limit=0", "q=shaft&limit=abc", "q=shaft&limit=51"]) {
      const res = await request.get(search(query));
      expect(res.status(), query).toBe(400);
      expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
    }
  });

  test("returns 404 for an unknown inlay", async ({ request }) => {
    const res = await request.get(`${apiUrl}/api/inlays/nope/search?q=shaft`);
    expect(res.status()).toBe(404);
  });

  test("is listed in the OpenAPI spec with its query params", async ({ request }) => {
    const spec = await (await request.get(`${apiUrl}/api/openapi.json`)).json();
    const params = spec.paths["/api/inlays/{id}/search"].get.parameters;
    expect(params.map((p: { name: string; in: string }) => `${p.in}:${p.name}`).sort()).toEqual([
      "path:id",
      "query:limit",
      "query:q",
    ]);
  });
});
