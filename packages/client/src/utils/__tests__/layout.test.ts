import { describe, expect, it } from "vitest";
import { boundsOf, relativeTo } from "../layout";

describe("boundsOf", () => {
  it("wraps all rects", () => {
    expect(
      boundsOf([
        { x: 0, y: 0, w: 100, h: 50 },
        { x: 120, y: 60, w: 80, h: 40 },
      ]),
    ).toEqual({ x: 0, y: 0, w: 200, h: 100 });
  });

  it("adds padding on each side", () => {
    expect(boundsOf([{ x: 10, y: 10, w: 10, h: 10 }], 5)).toEqual({ x: 5, y: 5, w: 20, h: 20 });
  });

  it("returns an empty rect for no rects", () => {
    expect(boundsOf([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});

describe("relativeTo", () => {
  it("moves a rect into the origin's coordinates", () => {
    expect(relativeTo({ x: 50, y: 40, w: 10, h: 10 }, { x: 20, y: 10, w: 100, h: 100 })).toEqual({
      x: 30,
      y: 30,
      w: 10,
      h: 10,
    });
  });
});
