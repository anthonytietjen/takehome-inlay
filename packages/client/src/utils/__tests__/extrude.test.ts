import { describe, expect, it } from "vitest";
import { freeSides, ghostFor, overlaps } from "../extrude";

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
