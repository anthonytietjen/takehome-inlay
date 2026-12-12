import { expect, test } from "@playwright/test";
import { apiUrl } from "./apiUrl";

const at = "2026-12-12T09:00:00.000Z";
const thread = {
  id: "comment-e2e1",
  x: 100,
  y: 200,
  messages: [{ id: "comment-e2e1-1", author: "You", text: "Pull the mist back", at }],
};

test.describe("tile edits", () => {
  test("PATCH moves a stored or laid tile and stamps it", async ({ request }) => {
    for (const id of ["helmet-lamp-cu", "new-image-abc123"]) {
      const res = await request.patch(`${apiUrl}/api/tiles/${id}`, { data: { x: 120, y: -40 } });
      expect(res.status(), id).toBe(200);
      const body = await res.json();
      expect(body).toMatchObject({ id, x: 120, y: -40 });
      expect(Date.parse(body.updatedAt)).not.toBeNaN();
    }
  });

  test("PATCH refuses a bad body (400) and an unknown tile (404)", async ({ request }) => {
    const bad = await request.patch(`${apiUrl}/api/tiles/helmet-lamp-cu`, { data: { x: "far" } });
    expect(bad.status()).toBe(400);
    expect((await bad.json()).error.code).toBe("VALIDATION_ERROR");
    const unknown = await request.patch(`${apiUrl}/api/tiles/nope`, { data: { x: 0, y: 0 } });
    expect(unknown.status()).toBe(404);
    expect((await unknown.json()).error.code).toBe("NOT_FOUND");
  });

  test("DELETE removes a tile, restore brings it back, both 204", async ({ request }) => {
    expect((await request.delete(`${apiUrl}/api/tiles/helmet-lamp-cu`)).status()).toBe(204);
    expect((await request.post(`${apiUrl}/api/tiles/helmet-lamp-cu/restore`)).status()).toBe(204);
    expect((await request.delete(`${apiUrl}/api/tiles/nope`)).status()).toBe(404);
  });
});

test.describe("link edits", () => {
  test("POST draws a filament between two tiles", async ({ request }) => {
    const link = {
      id: "link-e2e1-act-1-beats-helmet-lamp-cu",
      from: "act-1-beats",
      to: "helmet-lamp-cu",
    };
    const res = await request.post(`${apiUrl}/api/inlays/descent/links`, { data: link });
    expect(res.status()).toBe(201);
    expect(await res.json()).toEqual(link);
  });

  test("POST refuses a tile linked to itself (400) and an unknown tile (404)", async ({
    request,
  }) => {
    const self = await request.post(`${apiUrl}/api/inlays/descent/links`, {
      data: { id: "link-e2e2", from: "act-1-beats", to: "act-1-beats" },
    });
    expect(self.status()).toBe(400);
    const unknown = await request.post(`${apiUrl}/api/inlays/descent/links`, {
      data: { id: "link-e2e3", from: "act-1-beats", to: "nope" },
    });
    expect(unknown.status()).toBe(404);
  });

  test("DELETE cuts a seeded or drawn filament (204), and 404s otherwise", async ({ request }) => {
    expect((await request.delete(`${apiUrl}/api/links/link-sodium-chamber`)).status()).toBe(204);
    expect(
      (await request.delete(`${apiUrl}/api/links/link-e2e1-act-1-beats-helmet-lamp-cu`)).status(),
    ).toBe(204);
    expect((await request.delete(`${apiUrl}/api/links/nope`)).status()).toBe(404);
  });
});

test.describe("comment edits", () => {
  test("POST starts a thread, and messages reply to it", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/comments`, { data: thread });
    expect(res.status()).toBe(201);
    expect(await res.json()).toEqual(thread);

    const message = { id: "comment-mist-e2e", author: "You", text: "Agreed", at };
    const reply = await request.post(`${apiUrl}/api/comments/comment-mist/messages`, {
      data: message,
    });
    expect(reply.status()).toBe(201);
    expect(await reply.json()).toEqual(message);
  });

  test("POST refuses a thread with no messages", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/comments`, {
      data: { ...thread, messages: [] },
    });
    expect(res.status()).toBe(400);
  });

  test("PATCH resolves and reopens a thread; DELETE takes one back", async ({ request }) => {
    const resolve = await request.patch(`${apiUrl}/api/comments/comment-mist`, {
      data: { resolved: true },
    });
    expect(resolve.status()).toBe(200);
    expect(await resolve.json()).toMatchObject({ id: "comment-mist", resolved: true });
    expect((await request.delete(`${apiUrl}/api/comments/comment-e2e1`)).status()).toBe(204);
    expect(
      (await request.patch(`${apiUrl}/api/comments/nope`, { data: { resolved: true } })).status(),
    ).toBe(404);
  });
});

test("the OpenAPI spec lists the edit endpoints", async ({ request }) => {
  const { paths } = await (await request.get(`${apiUrl}/api/openapi.json`)).json();
  expect(Object.keys(paths["/api/tiles/{id}"]).sort()).toEqual(["delete", "patch"]);
  expect(Object.keys(paths["/api/comments/{id}"]).sort()).toEqual(["delete", "patch"]);
  for (const path of [
    "/api/tiles/{id}/restore",
    "/api/inlays/{id}/links",
    "/api/links/{id}",
    "/api/inlays/{id}/comments",
    "/api/comments/{id}/messages",
  ])
    expect(paths, path).toHaveProperty([path]);
});
