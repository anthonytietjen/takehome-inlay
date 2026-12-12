import { CommentStateSchema, ErrorResponseSchema, TilePlacementSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";

const app = createApp();
const send = (method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    ...(body !== undefined && {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
const at = "2026-12-12T09:00:00.000Z";

describe("tile edits", () => {
  it("moves stored and laid tiles, stamping the time", async () => {
    for (const id of ["helmet-lamp-cu", "new-thought-abc"]) {
      const res = await send("PATCH", `/api/tiles/${id}`, { x: 10, y: 20 });
      expect(res.status).toBe(200);
      expect(TilePlacementSchema.parse(await res.json())).toMatchObject({ id, x: 10, y: 20 });
    }
  });

  it("refuses a non-finite position, and an unknown tile", async () => {
    expect((await send("PATCH", "/api/tiles/helmet-lamp-cu", { x: 1e9, y: 0 })).status).toBe(400);
    const res = await send("PATCH", "/api/tiles/new-cluster-abc", { x: 0, y: 0 });
    expect(res.status).toBe(404);
    expect(ErrorResponseSchema.parse(await res.json()).error.message).toContain("new-cluster-abc");
  });

  it("deletes and restores with 204", async () => {
    expect((await send("DELETE", "/api/tiles/helmet-lamp-cu")).status).toBe(204);
    expect((await send("POST", "/api/tiles/new-image-abc/restore")).status).toBe(204);
    expect((await send("DELETE", "/api/tiles/nope")).status).toBe(404);
  });
});

describe("link edits", () => {
  const link = {
    id: "link-abc-act-1-beats-helmet-lamp-cu",
    from: "act-1-beats",
    to: "helmet-lamp-cu",
  };

  it("draws a link between known tiles", async () => {
    const res = await send("POST", "/api/inlays/descent/links", link);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(link);
  });

  it("refuses a self link, an unknown tile and an unknown inlay", async () => {
    expect(
      (await send("POST", "/api/inlays/descent/links", { ...link, to: link.from })).status,
    ).toBe(400);
    expect((await send("POST", "/api/inlays/descent/links", { ...link, to: "nope" })).status).toBe(
      404,
    );
    expect((await send("POST", "/api/inlays/nope/links", link)).status).toBe(404);
  });

  it("cuts seeded and drawn links only", async () => {
    expect((await send("DELETE", "/api/links/link-sodium-chamber")).status).toBe(204);
    expect((await send("DELETE", `/api/links/${link.id}`)).status).toBe(204);
    expect((await send("DELETE", "/api/links/nope")).status).toBe(404);
  });
});

describe("comment edits", () => {
  const thread = {
    id: "comment-abc",
    x: 0,
    y: 0,
    messages: [{ id: "comment-abc-1", author: "You", text: "Hi", at }],
  };

  it("starts, replies to, resolves and deletes threads", async () => {
    expect((await send("POST", "/api/inlays/descent/comments", thread)).status).toBe(201);
    const reply = { id: "comment-abc-2", author: "You", text: "Again", at };
    expect((await send("POST", "/api/comments/comment-abc/messages", reply)).status).toBe(201);
    const res = await send("PATCH", "/api/comments/comment-mist", { resolved: true });
    expect(CommentStateSchema.parse(await res.json())).toMatchObject({ resolved: true });
    expect((await send("DELETE", "/api/comments/comment-abc")).status).toBe(204);
  });

  it("refuses an empty thread, an unknown inlay and an unknown thread", async () => {
    expect(
      (await send("POST", "/api/inlays/descent/comments", { ...thread, messages: [] })).status,
    ).toBe(400);
    expect((await send("POST", "/api/inlays/nope/comments", thread)).status).toBe(404);
    expect((await send("PATCH", "/api/comments/nope", { resolved: true })).status).toBe(404);
    expect((await send("DELETE", "/api/comments/nope")).status).toBe(404);
    const reply = { id: "nope-1", author: "You", text: "Hi", at };
    expect((await send("POST", "/api/comments/nope/messages", reply)).status).toBe(404);
  });
});
