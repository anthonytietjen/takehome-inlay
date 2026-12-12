import { describe, expect, it } from "vitest";
import { distanceLabel, edgeMarkers } from "../offscreen";

const viewport = { width: 1000, height: 600 };
const view = { x: 0, y: 0, w: 1000, h: 600 };
const insets = { top: 80, right: 24, bottom: 80, left: 24 };
const at = (id: string, x: number, y: number) => ({ id, rect: { x, y, w: 200, h: 100 } });

describe("edgeMarkers", () => {
  it("leaves out rects in view, even partly", () => {
    expect(edgeMarkers([at("a", 100, 100), at("b", 900, 100)], view, viewport, insets)).toEqual([]);
  });

  it("puts a rect due east on the right edge, level with it, with its distance", () => {
    const [m] = edgeMarkers([at("a", 2400, 250)], view, viewport, insets);
    expect(m).toMatchObject({ id: "a", side: "east", x: 976, y: 300, distance: 1400 });
    expect(distanceLabel(m!)).toBe("1400px east");
  });

  it("puts rects above on the top edge, and one far west on the left", () => {
    const [north, west] = edgeMarkers(
      [at("n", 400, -900), at("w", -3000, 200)],
      view,
      viewport,
      insets,
    );
    expect(north).toMatchObject({ side: "north", y: 80, distance: 800 });
    expect(west).toMatchObject({ side: "west", x: 24 });
  });

  it("scales with zoom: distances stay in canvas pixels", () => {
    const zoomedOut = { x: 0, y: 0, w: 2000, h: 1200 };
    const [m] = edgeMarkers([at("a", 3400, 550)], zoomedOut, viewport, insets);
    expect(m).toMatchObject({ side: "east", distance: 1400, y: 300 });
  });

  it("spaces markers that share an edge, inside the insets", () => {
    const ms = edgeMarkers(
      [at("a", 2400, 250), at("b", 2400, 260), at("c", 2400, 4000)],
      view,
      viewport,
      insets,
    );
    const ys = ms.map((m) => m.y).sort((p, q) => p - q);
    expect(ys[1]! - ys[0]!).toBeGreaterThanOrEqual(56);
    expect(Math.max(...ys)).toBeLessThanOrEqual(520);
  });
});
