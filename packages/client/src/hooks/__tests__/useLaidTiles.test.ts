import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testInlay } from "../../test/fixtures";
import { server } from "../../test/server";
import { API_BASE_URL, ApiError, buildUrl } from "../../utils/apiClient";
import { NEW_CLUSTER_NAME, refused, requestsFor, useLaidTiles, type Change } from "../useLaidTiles";

const [thought, image] = testInlay.tiles as [
  (typeof testInlay.tiles)[0],
  (typeof testInlay.tiles)[0],
];
const link = { id: "link-abc-t-thought-t-image", from: thought.id, to: image.id };
const thread = testInlay.comments[0]!;

/** Records "METHOD /path" for each api request. */
function record() {
  const sent: string[] = [];
  const listener = ({ request }: { request: Request }) => {
    const url = new URL(request.url);
    if (request.method !== "GET") sent.push(`${request.method} ${url.pathname}`);
  };
  server.events.on("request:start", listener);
  return { sent, stop: () => server.events.removeListener("request:start", listener) };
}

async function sentFor(change: Change, forwards: boolean) {
  const { sent, stop } = record();
  await Promise.all(requestsFor("test", change, forwards).map((r) => r()));
  stop();
  return sent.sort();
}

describe("requestsFor", () => {
  it("moves each placed tile, to after or back to before", async () => {
    const change: Change = {
      kind: "move",
      name: "Cluster one",
      before: [{ id: "t-thought", x: 0, y: 0 }],
      after: [
        { id: "t-thought", x: 30, y: 0 },
        { id: "pending-new-image-x", x: 0, y: 0 },
      ],
    };
    expect(await sentFor(change, true)).toEqual(["PATCH /api/tiles/t-thought"]);
    expect(requestsFor("test", change, false)).toHaveLength(1);
  });

  it("deletes a tile, and restores it on undo", async () => {
    const change: Change = { kind: "remove", tile: thought, laid: false };
    expect(await sentFor(change, true)).toEqual(["DELETE /api/tiles/t-thought"]);
    expect(await sentFor(change, false)).toEqual(["POST /api/tiles/t-thought/restore"]);
  });

  it("an undone lay deletes the tile, and redo restores it", async () => {
    const change: Change = { kind: "add", clusters: [], tiles: [image] };
    expect(await sentFor(change, false)).toEqual(["DELETE /api/tiles/t-image"]);
    expect(await sentFor(change, true)).toEqual(["POST /api/tiles/t-image/restore"]);
  });

  it("draws and cuts filaments, each the other's undo", async () => {
    const drawn: Change = { kind: "link", link };
    const cut: Change = { kind: "unlink", link, seeded: true };
    expect(await sentFor(drawn, true)).toEqual(["POST /api/inlays/test/links"]);
    expect(await sentFor(drawn, false)).toEqual([`DELETE /api/links/${link.id}`]);
    expect(await sentFor(cut, true)).toEqual([`DELETE /api/links/${link.id}`]);
    expect(await sentFor(cut, false)).toEqual(["POST /api/inlays/test/links"]);
  });

  it("starts and takes back threads, and resolves or reopens them", async () => {
    expect(await sentFor({ kind: "comment", thread }, true)).toEqual([
      "POST /api/inlays/test/comments",
    ]);
    expect(await sentFor({ kind: "comment", thread }, false)).toEqual([
      `DELETE /api/comments/${thread.id}`,
    ]);
    expect(await sentFor({ kind: "resolve", thread }, true)).toEqual([
      `PATCH /api/comments/${thread.id}`,
    ]);
  });

  it("sends each step of a batch", async () => {
    const change: Change = {
      kind: "batch",
      name: "2 tiles",
      changes: [
        { kind: "remove", tile: thought, laid: false },
        { kind: "remove", tile: image, laid: true },
      ],
    };
    expect(await sentFor(change, true)).toEqual([
      "DELETE /api/tiles/t-image",
      "DELETE /api/tiles/t-thought",
    ]);
  });
});

describe("refused", () => {
  it("is true for a 4xx other than 429", () => {
    expect(refused(new ApiError("Bad", 400, "VALIDATION_ERROR"))).toBe(true);
    expect(refused(new ApiError("Gone", 404, "NOT_FOUND"))).toBe(true);
    expect(refused(new ApiError("Busy", 429, "RATE_LIMITED"))).toBe(false);
    expect(refused(new ApiError("Down", 500, "INTERNAL_ERROR"))).toBe(false);
    expect(refused(new ApiError("Offline", 0, "NETWORK_ERROR"))).toBe(false);
    expect(refused(new Error("other"))).toBe(false);
  });
});

describe("useLaidTiles", () => {
  beforeEach(() => localStorage.clear());

  it("rolls a refused move back, off the undo stack, with the reason", async () => {
    server.use(
      http.patch(buildUrl(API_BASE_URL, "/api/tiles/:id"), () =>
        HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "No tile with that id", requestId: "r" } },
          { status: 404 },
        ),
      ),
    );
    const { result } = renderHook(() => useLaidTiles("test"));
    act(() =>
      result.current.move(
        "Thought",
        [{ id: "t-thought", x: 0, y: 0 }],
        [{ id: "t-thought", x: 90, y: 0 }],
      ),
    );
    expect(result.current.moved["t-thought"]).toEqual({ x: 90, y: 0 });
    await waitFor(() =>
      expect(result.current.error).toBe("Couldn't save the move. No tile with that id"),
    );
    expect(result.current.moved["t-thought"]).toEqual({ x: 0, y: 0 });
    let undone: Change | null = null;
    act(() => {
      undone = result.current.undo();
    });
    expect(undone).toBeNull();
  });

  it("keeps a move when the api is busy", async () => {
    const busy = vi.fn(() =>
      HttpResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests", requestId: "r" } },
        { status: 429 },
      ),
    );
    server.use(http.patch(buildUrl(API_BASE_URL, "/api/tiles/:id"), busy));
    const { result } = renderHook(() => useLaidTiles("test"));
    act(() =>
      result.current.move(
        "Thought",
        [{ id: "t-thought", x: 0, y: 0 }],
        [{ id: "t-thought", x: 90, y: 0 }],
      ),
    );
    await waitFor(() => expect(busy).toHaveBeenCalled());
    expect(result.current.error).toBeNull();
    expect(result.current.moved["t-thought"]).toEqual({ x: 90, y: 0 });
  });

  it("takes a refused reply back out of the thread", async () => {
    server.use(
      http.post(buildUrl(API_BASE_URL, "/api/comments/:id/messages"), () =>
        HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "No thread with that id", requestId: "r" } },
          { status: 404 },
        ),
      ),
    );
    const { result } = renderHook(() => useLaidTiles("test"));
    act(() => result.current.reply(thread, "You", "Agreed"));
    expect(result.current.threads[0]?.messages).toHaveLength(thread.messages.length + 1);
    await waitFor(() =>
      expect(result.current.error).toBe("Couldn't send the reply. No thread with that id"),
    );
    expect(result.current.threads[0]?.messages).toHaveLength(thread.messages.length);
  });

  it("extruding from a floating tile makes a cluster of the two, one undo step", async () => {
    server.use(
      http.post(buildUrl(API_BASE_URL, "/api/inlays/:id/clusters"), async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        return HttpResponse.json({ id: "new-cluster-abc", name }, { status: 201 });
      }),
      http.post(buildUrl(API_BASE_URL, "/api/inlays/:id/tiles"), async ({ request }) => {
        const body = (await request.json()) as { clusterId: string };
        return HttpResponse.json(
          { ...image, id: "new-image-abc", clusterId: body.clusterId },
          { status: 201 },
        );
      }),
    );
    const { result } = renderHook(() => useLaidTiles("test"));
    let tile: Awaited<ReturnType<typeof result.current.lay>> = null;
    await act(async () => {
      tile = await result.current.lay("image", { x: 0, y: 300 }, {}, "t-floating");
    });
    expect(tile).toMatchObject({ id: "new-image-abc", clusterId: "new-cluster-abc" });
    expect(result.current.clusters).toEqual([{ id: "new-cluster-abc", name: NEW_CLUSTER_NAME }]);
    expect(result.current.joined).toEqual({ "t-floating": "new-cluster-abc" });

    act(() => {
      result.current.undo();
    });
    expect(result.current.clusters).toEqual([]);
    expect(result.current.joined).toEqual({});
    act(() => {
      result.current.redo();
    });
    expect(result.current.joined).toEqual({ "t-floating": "new-cluster-abc" });
  });

  it("rolls the new cluster back if the api refuses it", async () => {
    server.use(
      http.post(buildUrl(API_BASE_URL, "/api/inlays/:id/clusters"), () =>
        HttpResponse.json(
          { error: { code: "NOT_FOUND", message: "No tile with that id", requestId: "r" } },
          { status: 404 },
        ),
      ),
    );
    const { result } = renderHook(() => useLaidTiles("test"));
    await act(async () => {
      await result.current.lay("image", { x: 0, y: 300 }, {}, "t-floating");
    });
    expect(result.current.clusters).toEqual([]);
    expect(result.current.tiles).toEqual([]);
    expect(result.current.joined).toEqual({});
    expect(result.current.error).toBe("Couldn't lay the tile. No tile with that id");
  });
});
