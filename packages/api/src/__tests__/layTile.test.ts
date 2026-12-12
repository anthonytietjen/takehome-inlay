import {
  LaidStarterSchema,
  laidTileKind,
  newStarter,
  newTile,
  STARTER_NAMES,
  TILE_DEFAULTS,
  TileSchema,
} from "@inlay/shared";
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

describe("newStarter", () => {
  it.each(["story", "moodboard", "freeform"] as const)(
    "lays a valid %s cluster centred on the point",
    (starter) => {
      const laid = LaidStarterSchema.parse(newStarter({ starter, x: 100, y: 200 }));
      const [cluster] = laid.clusters;
      expect(cluster!.name).toBe(STARTER_NAMES[starter]);
      expect(laid.tiles.every((t) => t.clusterId === cluster!.id)).toBe(true);
      const left = Math.min(...laid.tiles.map((t) => t.x));
      const right = Math.max(...laid.tiles.map((t) => t.x + t.w));
      const top = Math.min(...laid.tiles.map((t) => t.y));
      const bottom = Math.max(...laid.tiles.map((t) => t.y + t.h));
      expect(Math.abs((left + right) / 2 - 100)).toBeLessThanOrEqual(1);
      expect(Math.abs((top + bottom) / 2 - 200)).toBeLessThanOrEqual(1);
    },
  );

  it("gives each tile its own id, naming its kind", () => {
    const { tiles } = newStarter({ starter: "freeform", x: 0, y: 0 });
    expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
    for (const t of tiles) expect(laidTileKind(t.id)).toBe(t.kind);
  });

  it("fills the outline's beats and the style reference's pins", () => {
    const { tiles } = newStarter({ starter: "freeform", x: 0, y: 0 });
    const outline = tiles.find((t) => t.title === "Outline");
    const mood = tiles.find((t) => t.kind === "mood");
    expect(outline?.kind === "thought" && outline.content.beats.length).toBe(4);
    expect(mood?.kind === "mood" && mood.content.pins.length).toBe(4);
  });
});

describe("newTile with a size, cluster and title", () => {
  it("uses them in place of the defaults", () => {
    const tile = newTile({
      kind: "image",
      x: 100,
      y: 100,
      w: 168,
      h: 196,
      clusterId: "act-1",
      title: "New image inlay",
    });
    expect(tile).toMatchObject({ w: 168, h: 196, clusterId: "act-1", title: "New image inlay" });
    expect(tile.x + tile.w / 2).toBe(100);
  });
});
