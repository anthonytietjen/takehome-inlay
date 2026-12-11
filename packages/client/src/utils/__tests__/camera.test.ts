import { describe, expect, it } from "vitest";
import { centreOf, fitCamera, nextPreset, panBy, tierOf, zoomAt } from "../camera";

const insets = { top: 80, right: 24, bottom: 64, left: 24 };

describe("tierOf", () => {
  it("follows spec 08", () => {
    expect(tierOf(1)).toBe("Interactive");
    expect(tierOf(0.61)).toBe("Interactive");
    expect(tierOf(0.6)).toBe("Read-only");
    expect(tierOf(0.36)).toBe("Read-only");
    expect(tierOf(0.35)).toBe("Blueprint");
    expect(tierOf(0.2)).toBe("Blueprint");
  });
});

describe("fitCamera", () => {
  it("never zooms in past 100%, and centres the scene", () => {
    const cam = fitCamera({ x: 0, y: 0, w: 200, h: 100 }, { width: 1000, height: 800 }, insets);
    expect(cam.zoom).toBe(1);
    expect(cam.tx).toBe(24 + (952 - 200) / 2);
    expect(cam.ty).toBe(80 + (656 - 100) / 2);
  });

  it("shrinks a large scene to fit the available space", () => {
    const scene = { x: -50, y: -40, w: 1904, h: 656 };
    const cam = fitCamera(scene, { width: 1000, height: 800 }, insets);
    expect(cam.zoom).toBe(0.5);
    expect(scene.x * cam.zoom + cam.tx).toBe(24);
  });
});

describe("zoomAt", () => {
  it("keeps the point under the cursor still", () => {
    const cam = { tx: 100, ty: 50, zoom: 1 };
    const next = zoomAt(cam, 2, { x: 300, y: 250 });
    expect(next.zoom).toBe(2);
    // canvas point (200, 200) stays at screen (300, 250)
    expect(200 * next.zoom + next.tx).toBe(300);
    expect(200 * next.zoom + next.ty).toBe(250);
  });

  it("clamps the zoom", () => {
    expect(zoomAt({ tx: 0, ty: 0, zoom: 1 }, 10, { x: 0, y: 0 }).zoom).toBe(2);
    expect(zoomAt({ tx: 0, ty: 0, zoom: 1 }, 0.01, { x: 0, y: 0 }).zoom).toBe(0.2);
  });
});

describe("nextPreset", () => {
  it("snaps to the tier's preset, then cycles 100, 60, 35", () => {
    expect(nextPreset(0.9)).toBe(1);
    expect(nextPreset(0.5)).toBe(0.6);
    expect(nextPreset(0.25)).toBe(0.35);
    expect(nextPreset(1)).toBe(0.6);
    expect(nextPreset(0.6)).toBe(0.35);
    expect(nextPreset(0.35)).toBe(1);
  });
});

describe("panBy and centreOf", () => {
  it("moves the camera and reports the canvas point at the centre", () => {
    const cam = panBy({ tx: 0, ty: 0, zoom: 0.5 }, 100, -50);
    expect(cam).toEqual({ tx: 100, ty: -50, zoom: 0.5 });
    expect(centreOf(cam, { width: 400, height: 300 })).toEqual({ x: 200, y: 400 });
  });
});
