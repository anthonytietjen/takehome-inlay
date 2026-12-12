import { describe, expect, it } from "vitest";
import { testInlay } from "../../test/fixtures";
import { searchInlay as searchOnApi } from "@inlay/shared";
import { findMatch, searchResults as searchInlay } from "../search";

describe("findMatch", () => {
  it("marks the first match, ignoring case", () => {
    expect(findMatch("Down the Shaft we go", "shaft")).toEqual({
      before: "Down the ",
      match: "Shaft",
      after: " we go",
    });
    expect(findMatch("nothing here", "shaft")).toBeNull();
  });

  it("trims long text around the match", () => {
    const text = `${"a".repeat(50)}shaft${"b".repeat(50)}`;
    const m = findMatch(text, "shaft")!;
    expect(m.before).toBe(`…${"a".repeat(28)}`);
    expect(m.after).toBe(`${"b".repeat(28)}…`);
  });
});

describe("searchInlay", () => {
  const { tiles, clusters } = testInlay;

  it("finds nothing for a blank query", () => {
    expect(searchInlay("  ", tiles, clusters)).toEqual({ tiles: [], clusters: [] });
  });

  it("puts title matches first, one result per tile", () => {
    const thought = tiles.find((t) => t.id === "t-thought")!;
    const image = tiles.find((t) => t.id === "t-image")!;
    // "wide" is in the thought's beats (read first) and in the image's title.
    const beats = { ...thought, content: { beats: ["A wide beat", "Another wide one"] } };
    const results = searchInlay("wide", [beats, image] as typeof tiles, clusters).tiles;
    expect(results.map((r) => [r.tile.id, r.where])).toEqual([
      ["t-image", "image"],
      ["t-thought", "line 1"],
    ]);
  });

  it("says where a match was found and which cluster holds the tile", () => {
    const thought = tiles.find((t) => t.kind === "thought")!;
    const beat = thought.kind === "thought" ? thought.content.beats[0]! : "";
    const [result] = searchInlay(beat.slice(0, 6), [thought], clusters).tiles;
    expect(result?.where).toBe("line 1");
    expect(result?.context).toBe(
      clusters.find((c) => c.id === thought.clusterId)?.name ?? "Floating",
    );
  });

  it("lists a cluster that holds a match, with its tile count", () => {
    const tile = tiles.find((t) => t.clusterId)!;
    const { clusters: found } = searchInlay(tile.title, tiles, clusters);
    expect(found.map((c) => c.cluster.id)).toContain(tile.clusterId);
    expect(found[0]?.tileCount).toBe(tiles.filter((t) => t.clusterId === tile.clusterId).length);
  });
});

describe("searchResults with the api's results", () => {
  const { tiles, clusters } = testInlay;
  const server = (q: string, list = tiles) => ({
    response: searchOnApi({ q, limit: 20 }, list, clusters),
    tileIds: new Set(tiles.map((t) => t.id)),
    clusterIds: new Set(clusters.map((c) => c.id)),
  });

  it("matches a local search when nothing is laid", () => {
    expect(searchInlay("wide", tiles, clusters, server("wide"))).toEqual(
      searchInlay("wide", tiles, clusters),
    );
  });

  it("uses where tiles are now, and leaves out deleted ones", () => {
    const image = tiles.find((t) => t.id === "t-image")!;
    const moved = { ...image, x: 999 };
    const found = searchInlay("wide", [moved], clusters, server("wide")).tiles;
    expect(found.map((r) => r.tile)).toEqual([moved]);
    expect(searchInlay("wide", [], clusters, server("wide")).tiles).toEqual([]);
  });

  it("searches laid tiles and clusters here", () => {
    const laidCluster = { id: "new-cluster-x", name: "Wide open" };
    const laid = {
      ...tiles[0]!,
      id: "new-thought-x",
      title: "Wide note",
      clusterId: laidCluster.id,
    };
    const found = searchInlay("wide", [...tiles, laid], [...clusters, laidCluster], server("wide"));
    expect(found.tiles.map((r) => r.tile.id).sort()).toEqual(["new-thought-x", "t-image"]);
    expect(found.clusters.map((c) => [c.cluster.id, c.name?.match ?? null])).toEqual([
      ["c-1", null],
      ["new-cluster-x", "Wide"],
    ]);
  });

  it("falls back to laid tiles only when the api failed", () => {
    const failed = { ...server("wide"), response: null };
    expect(searchInlay("wide", tiles, clusters, failed).tiles).toEqual([]);
  });
});
