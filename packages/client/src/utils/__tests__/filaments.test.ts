import { describe, expect, it } from "vitest";
import { anchorsFor, filamentPath, linkBetween, nearestPort, portsOf, seatOf } from "../filaments";

const left = { x: 0, y: 0, w: 200, h: 100 };
const right = { x: 400, y: 0, w: 200, h: 100 };
const below = { x: 0, y: 300, w: 200, h: 100 };

describe("portsOf", () => {
  it("puts two ports a side at the quarters", () => {
    const ports = portsOf(left);
    expect(ports).toHaveLength(8);
    expect(ports.filter((p) => p.side === "east")).toEqual([
      { side: "east", x: 200, y: 25 },
      { side: "east", x: 200, y: 75 },
    ]);
    expect(ports.filter((p) => p.side === "north").map((p) => p.x)).toEqual([50, 150]);
  });
});

describe("anchorsFor", () => {
  it("seats side by side tiles on their facing edges", () => {
    const { a, b } = anchorsFor(left, right);
    expect(a.side).toBe("east");
    expect(b.side).toBe("west");
  });

  it("seats stacked tiles on south and north", () => {
    const { a, b } = anchorsFor(left, below);
    expect(a.side).toBe("south");
    expect(b.side).toBe("north");
  });
});

describe("nearestPort", () => {
  it("finds the port closest to a point", () => {
    expect(nearestPort(left, { x: 210, y: 80 })).toEqual({ side: "east", x: 200, y: 75 });
  });
});

describe("filamentPath", () => {
  it("leaves each port straight out along its side", () => {
    expect(filamentPath({ side: "east", x: 200, y: 25 }, { side: "west", x: 400, y: 25 })).toBe(
      "M200 25 C 280 25, 320 25, 400 25",
    );
  });

  it("ends at a loose point while dragging, with a minimum reach", () => {
    expect(filamentPath({ side: "south", x: 0, y: 0 }, { x: 10, y: 0 })).toBe(
      "M0 0 C 0 36, 10 0, 10 0",
    );
  });
});

describe("seatOf", () => {
  it("moves a port 3px inside the rim, to the middle of its pad", () => {
    expect(seatOf({ side: "east", x: 200, y: 25 })).toEqual({ side: "east", x: 197, y: 25 });
    expect(seatOf({ side: "north", x: 50, y: 0 })).toEqual({ side: "north", x: 50, y: 3 });
  });
});

describe("linkBetween", () => {
  it("finds a link in either direction", () => {
    const links = [{ id: "l", from: "a", to: "b" }];
    expect(linkBetween(links, "b", "a")).toBe(links[0]);
    expect(linkBetween(links, "a", "c")).toBeUndefined();
  });
});
