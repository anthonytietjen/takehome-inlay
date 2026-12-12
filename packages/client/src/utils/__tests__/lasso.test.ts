import { describe, expect, it } from "vitest";
import { insideLoop, lassoed, loopPath, selectionName } from "../lasso";

const square = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

describe("insideLoop", () => {
  it("tells inside from outside", () => {
    expect(insideLoop({ x: 50, y: 50 }, square)).toBe(true);
    expect(insideLoop({ x: 150, y: 50 }, square)).toBe(false);
  });

  it("handles a concave loop", () => {
    const u = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 70 },
      { x: 70, y: 70 },
      { x: 70, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(insideLoop({ x: 50, y: 30 }, u)).toBe(false);
    expect(insideLoop({ x: 50, y: 90 }, u)).toBe(true);
  });
});

describe("lassoed", () => {
  it("takes rects whose centre is inside", () => {
    const rects = [
      { id: "in", x: 20, y: 20, w: 40, h: 40 },
      { id: "half", x: 80, y: 20, w: 60, h: 40 },
      { id: "out", x: 200, y: 20, w: 40, h: 40 },
    ];
    expect(lassoed(rects, square).map((r) => r.id)).toEqual(["in"]);
    expect(lassoed(rects, square.slice(0, 2))).toEqual([]);
  });
});

describe("loopPath and selectionName", () => {
  it("draws a closed path and names a selection", () => {
    expect(loopPath(square.slice(0, 3))).toBe("M0 0 L100 0 L100 100 Z");
    expect(loopPath([])).toBe("");
    expect(selectionName(["Plate"])).toBe("Plate");
    expect(selectionName(["A", "B"])).toBe("2 tiles");
  });
});
