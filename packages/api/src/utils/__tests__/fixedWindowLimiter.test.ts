import { describe, expect, it } from "vitest";
import { createFixedWindowLimiter } from "../fixedWindowLimiter";

function setup(limit = 2) {
  let time = 0;
  const check = createFixedWindowLimiter({ limit, windowMs: 60_000, now: () => time });
  return { check, advance: (ms: number) => (time += ms) };
}

describe("createFixedWindowLimiter", () => {
  it("allows requests up to the limit, then blocks with a retry time", () => {
    const { check, advance } = setup();
    expect(check("a")).toEqual({ allowed: true, remaining: 1 });
    expect(check("a")).toEqual({ allowed: true, remaining: 0 });
    advance(15_000);
    expect(check("a")).toEqual({ allowed: false, retryAfterSeconds: 45 });
  });

  it("counts each key separately", () => {
    const { check } = setup(1);
    expect(check("a").allowed).toBe(true);
    expect(check("b").allowed).toBe(true);
    expect(check("a").allowed).toBe(false);
  });

  it("starts a new window once the old one ends", () => {
    const { check, advance } = setup(1);
    check("a");
    expect(check("a").allowed).toBe(false);
    advance(60_000);
    expect(check("a").allowed).toBe(true);
  });
});
