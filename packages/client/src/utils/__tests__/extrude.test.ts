import { describe, expect, it } from "vitest";
import { dragGhost, freeSides, ghostFor, ghostLabel, overlaps, roomToward } from "../extrude";

const parent = { id: "p", x: 0, y: 0, w: 280, h: 196 };

describe("ghostFor", () => {
  it("matches the spec's demo sizes, one seam away", () => {
    expect(ghostFor(parent, "east")).toEqual({ x: 288, y: 0, w: 168, h: 196 });
    expect(ghostFor(parent, "west")).toEqual({ x: -176, y: 0, w: 168, h: 196 });
    expect(ghostFor(parent, "south")).toEqual({ x: 0, y: 204, w: 280, h: 132 });
    expect(ghostFor(parent, "north")).toEqual({ x: 0, y: -140, w: 280, h: 132 });
  });
});

describe("overlaps", () => {
  it("counts shared area, not touching edges", () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
  });
});

describe("freeSides", () => {
  it("is all four sides for a tile on its own", () => {
    expect(freeSides(parent, [parent])).toEqual(["north", "east", "south", "west"]);
  });

  it("leaves out a side whose ghost would cover a neighbour", () => {
    const east = { id: "e", x: 288, y: 0, w: 100, h: 100 };
    const farSouth = { id: "s", x: 0, y: 400, w: 280, h: 100 };
    expect(freeSides(parent, [parent, east, farSouth])).toEqual(["north", "south", "west"]);
  });
});

describe("dragGhost", () => {
  it("follows the pull, less the seam", () => {
    const dragged = dragGhost(parent, "east", 88, 1000, 12);
    expect(dragged.ghost).toEqual({ x: 288, y: 0, w: 80, h: 196 });
    expect(dragged.ratio).toBeNull();
    expect(ghostLabel(dragged)).toBe("Pulling: 80 × 196");
  });

  it("snaps to the nearest ratio within reach", () => {
    const dragged = dragGhost(parent, "east", 8 + 190, 1000, 12);
    expect(dragged.ghost.w).toBe(196);
    expect(dragged.ratio?.name).toBe("square");
    expect(ghostLabel(dragged)).toBe("1:1 · 196 × 196 · Snapping to square");
  });

  it("snaps north and south by height", () => {
    const dragged = dragGhost(parent, "south", 8 + 170, 1000, 12);
    expect(dragged.ghost).toEqual({ x: 0, y: 204, w: 280, h: 158 });
    expect(dragged.ratio?.label).toBe("16:9");
  });

  it("stops at the room it has, and doesn't snap past it", () => {
    const dragged = dragGhost(parent, "east", 900, 150, 12);
    expect(dragged.ghost.w).toBe(150);
    expect(dragged.ratio).toBeNull();
  });
});

describe("roomToward", () => {
  it("is the gap to the nearest tile in the path, less a seam", () => {
    const wall = { id: "w", x: 600, y: 100, w: 50, h: 300 };
    const aside = { id: "a", x: 400, y: 500, w: 50, h: 50 };
    expect(roomToward(parent, "east", [parent, wall, aside])).toBe(600 - 288 - 8);
    expect(roomToward(parent, "west", [parent, wall])).toBe(1200);
  });
});
