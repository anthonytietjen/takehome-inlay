import { laidTileKind, newTile, TILE_DEFAULTS, TileSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";

describe("newTile", () => {
  it.each(["image", "thought", "mood", "deck"] as const)("lays a valid %s tile", (kind) => {
    const tile = newTile({ kind, x: 0, y: 0 });
    expect(TileSchema.parse(tile)).toEqual(tile);
    expect(tile.title).toBe(TILE_DEFAULTS[kind].title);
    expect(tile.clusterId).toBeNull();
  });

  it("centres the tile on the point", () => {
    const tile = newTile({ kind: "image", x: 500, y: 300 });
    expect(tile.x + tile.w / 2).toBe(500);
    expect(tile.y + tile.h / 2).toBe(300);
  });

  it("names its kind in the id", () => {
    const tile = newTile({ kind: "mood", x: 0, y: 0 }, 1_000, () => 0.5);
    expect(tile.id).toBe(
      `new-mood-${(1_000).toString(36)}${Math.floor(0.5 * 36 ** 4).toString(36)}`,
    );
    expect(laidTileKind(tile.id)).toBe("mood");
  });
});

describe("laidTileKind", () => {
  it("is null for ids the api didn't lay", () => {
    expect(laidTileKind("chamber-plate-02")).toBeNull();
    expect(laidTileKind("new-comment-abc")).toBeNull();
    expect(laidTileKind("new-image-")).toBeNull();
  });
});
