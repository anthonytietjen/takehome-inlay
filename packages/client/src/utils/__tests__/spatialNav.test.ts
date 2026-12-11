import { describe, expect, it } from "vitest";
import { nextInDirection } from "../spatialNav";

// The seeded Descent layout (spec 03 reference grid).
const tiles = [
  { id: "beats", x: 0, y: 0, w: 268, h: 398 },
  { id: "shaft", x: 276, y: 0, w: 316, h: 398 },
  { id: "sodium", x: 600, y: 0, w: 316, h: 188 },
  { id: "helmet", x: 600, y: 196, w: 316, h: 202 },
  { id: "deck", x: 0, y: 406, w: 592, h: 156 },
  { id: "chamber", x: 1006, y: 348, w: 288, h: 200 },
];
const byId = (id: string) => tiles.find((t) => t.id === id)!;
const go = (from: string, dir: "left" | "right" | "up" | "down") =>
  nextInDirection(tiles, byId(from), dir)?.id;

describe("nextInDirection", () => {
  it("moves along a row, preferring the tile whose top lines up", () => {
    expect(go("beats", "right")).toBe("shaft");
    expect(go("shaft", "right")).toBe("sodium");
    expect(go("sodium", "left")).toBe("shaft");
  });

  it("moves down and up a column", () => {
    expect(go("sodium", "down")).toBe("helmet");
    expect(go("helmet", "up")).toBe("sodium");
    expect(go("beats", "down")).toBe("deck");
    expect(go("deck", "up")).toBe("beats");
  });

  it("skips tiles that overlap on the axis of travel", () => {
    // Chamber starts above Helmet's bottom edge, so it's not below Helmet.
    expect(go("helmet", "down")).toBe("deck");
    expect(go("helmet", "right")).toBe("chamber");
    expect(go("chamber", "left")).toBe("helmet");
  });

  it("returns nothing at the edge of the board", () => {
    expect(go("beats", "left")).toBeUndefined();
    expect(go("beats", "up")).toBeUndefined();
    expect(go("chamber", "right")).toBeUndefined();
  });
});
