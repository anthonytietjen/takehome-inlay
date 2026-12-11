import { describe, expect, it } from "vitest";
import { parseLatencyRange, pickLatency } from "../parseLatencyRange";

describe("parseLatencyRange", () => {
  it("parses a range", () => {
    expect(parseLatencyRange("200-800")).toEqual({ min: 200, max: 800 });
    expect(parseLatencyRange(" 100 - 300 ")).toEqual({ min: 100, max: 300 });
  });

  it("parses a fixed delay and 0 for none", () => {
    expect(parseLatencyRange("300")).toEqual({ min: 300, max: 300 });
    expect(parseLatencyRange("0")).toEqual({ min: 0, max: 0 });
  });

  it("falls back to the default when unset or invalid", () => {
    const fallback = { min: 200, max: 800 };
    expect(parseLatencyRange(undefined)).toEqual(fallback);
    expect(parseLatencyRange("fast")).toEqual(fallback);
    expect(parseLatencyRange("800-200")).toEqual(fallback);
  });
});

describe("pickLatency", () => {
  it("stays within the range", () => {
    expect(pickLatency({ min: 200, max: 800 }, () => 0)).toBe(200);
    expect(pickLatency({ min: 200, max: 800 }, () => 0.5)).toBe(500);
    expect(pickLatency({ min: 200, max: 800 }, () => 0.9999)).toBe(800);
  });
});
