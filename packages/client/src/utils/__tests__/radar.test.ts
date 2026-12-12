import { describe, expect, it } from "vitest";
import { countLabel, jobTile, radarFrame, viewOf } from "../radar";

describe("viewOf", () => {
  it("is the canvas rect the camera shows", () => {
    expect(viewOf({ tx: -200, ty: 100, zoom: 2 }, { width: 800, height: 600 })).toEqual({
      x: 100,
      y: -50,
      w: 400,
      h: 300,
    });
  });
});

describe("radarFrame", () => {
  const box = { width: 296, height: 186 };

  it("fits the scene and view into the box, centred, and maps back", () => {
    const scene = { x: 0, y: 0, w: 1000, h: 400 };
    const view = { x: 0, y: 0, w: 500, h: 300 };
    const f = radarFrame(scene, view, box, 12);
    expect(f.scale).toBeCloseTo(272 / 1000);
    const r = f.toRadar(scene);
    expect(r.x).toBeCloseTo(12);
    expect(r.x + r.w).toBeCloseTo(284);
    expect(r.y + r.h / 2).toBeCloseTo(93);
    const p = f.toCanvas({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    expect(p.x).toBeCloseTo(500);
    expect(p.y).toBeCloseTo(200);
  });

  it("keeps the view on the map when it's far from the scene", () => {
    const f = radarFrame({ x: 0, y: 0, w: 100, h: 100 }, { x: 900, y: 0, w: 100, h: 100 }, box, 12);
    const you = f.toRadar({ x: 900, y: 0, w: 100, h: 100 });
    expect(you.x + you.w).toBeLessThanOrEqual(284.001);
  });

  it("frames the view alone when the scene is empty", () => {
    const f = radarFrame({ x: 0, y: 0, w: 0, h: 0 }, { x: 50, y: 50, w: 100, h: 50 }, box, 12);
    expect(f.toRadar({ x: 50, y: 50, w: 100, h: 50 }).w).toBeCloseTo(272);
  });
});

describe("jobTile", () => {
  it("reads the tile and start time from a job id", () => {
    expect(jobTile("job-chamber-plate-02-lz5k-fail")).toEqual({
      tileId: "chamber-plate-02",
      startedAt: parseInt("lz5k", 36),
    });
    expect(jobTile("nope")).toBeNull();
  });
});

describe("countLabel", () => {
  it("counts clusters and tiles", () => {
    expect(countLabel(1, 6)).toBe("1 cluster · 6 tiles");
    expect(countLabel(4, 1)).toBe("4 clusters · 1 tile");
  });
});
