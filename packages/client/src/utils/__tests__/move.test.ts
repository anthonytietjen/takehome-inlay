import { describe, expect, it } from "vitest";
import { blocked, bodyOf, shifted } from "../move";

const tiles = [
  { id: "a", clusterId: "c", x: 0, y: 0, w: 100, h: 100 },
  { id: "b", clusterId: "c", x: 108, y: 0, w: 100, h: 100 },
  { id: "f", clusterId: null, x: 400, y: 0, w: 100, h: 100 },
];

describe("bodyOf", () => {
  it("is the whole cluster for a clustered tile, and the tile alone when floating", () => {
    expect(bodyOf(tiles[0]!, tiles).map((t) => t.id)).toEqual(["a", "b"]);
    expect(bodyOf(tiles[2]!, tiles).map((t) => t.id)).toEqual(["f"]);
  });
});

describe("blocked", () => {
  const cluster = tiles.slice(0, 2);
  it("allows moves into open space", () => {
    expect(blocked(cluster, 0, 300, tiles)).toBe(false);
    expect(blocked([tiles[2]!], 200, 0, tiles)).toBe(false);
  });

  it("refuses a move onto another body, counting the cluster's bed", () => {
    expect(blocked([tiles[2]!], -250, 0, tiles)).toBe(true);
    // 12px clear of the tiles, but inside the 24px bed.
    expect(blocked([tiles[2]!], -180, 0, tiles)).toBe(true);
    expect(blocked(cluster, 200, 0, tiles)).toBe(true);
  });
});

describe("shifted", () => {
  it("moves each member, rounded to whole pixels", () => {
    expect(shifted(tiles.slice(0, 2), 10.4, -5.6)).toEqual([
      { id: "a", x: 10, y: -6 },
      { id: "b", x: 118, y: -6 },
    ]);
  });
});
