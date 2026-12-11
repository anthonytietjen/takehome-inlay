import { describe, expect, it } from "vitest";
import { clampUnit, gradeFilter, gradeOverlays, type DeckSettings } from "../grade";

const deck: DeckSettings = { drift: 0.42, density: 0.6, grain: 0.35, mist: 0.7, grade: "sodium" };

describe("gradeFilter", () => {
  it("colours by grade", () => {
    expect(gradeFilter(deck)).toContain("sepia(0.35)");
    expect(gradeFilter({ ...deck, grade: "silver" })).toContain("grayscale(1)");
    expect(gradeFilter({ ...deck, grade: "neutral" })).toContain("saturate(1)");
  });

  it("maps density to contrast and mist to brightness", () => {
    expect(gradeFilter(deck)).toContain("contrast(1.04)");
    expect(gradeFilter({ ...deck, density: 0 })).toContain("contrast(0.8)");
    expect(gradeFilter(deck)).toContain("brightness(1.02)");
  });
});

describe("gradeOverlays", () => {
  it("scales grain and mist into overlay opacity", () => {
    expect(gradeOverlays(deck)).toEqual({ grain: 0.17, mist: 0.17 });
    expect(gradeOverlays({ ...deck, grain: 1, mist: 0 })).toEqual({ grain: 0.5, mist: 0 });
  });
});

describe("clampUnit", () => {
  it("keeps values within 0 to 1 on a 0.01 grid", () => {
    expect(clampUnit(1.2)).toBe(1);
    expect(clampUnit(-0.1)).toBe(0);
    expect(clampUnit(0.6000001)).toBe(0.6);
  });
});
