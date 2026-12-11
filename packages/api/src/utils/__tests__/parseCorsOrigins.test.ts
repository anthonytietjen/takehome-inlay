import { describe, expect, it } from "vitest";
import { DEFAULT_CORS_ORIGINS, parseCorsOrigins } from "../parseCorsOrigins";

describe("parseCorsOrigins", () => {
  it("falls back to the local client when unset", () => {
    expect(parseCorsOrigins(undefined)).toEqual(DEFAULT_CORS_ORIGINS);
  });

  it("falls back to the local client when empty", () => {
    expect(parseCorsOrigins(" , ")).toEqual(DEFAULT_CORS_ORIGINS);
  });

  it("splits, trims and drops trailing slashes", () => {
    expect(parseCorsOrigins(" https://inlay.app/ ,https://preview.inlay.app")).toEqual([
      "https://inlay.app",
      "https://preview.inlay.app",
    ]);
  });
});
