import { describe, expect, it } from "vitest";
import { initialOf, timeAgo, withMentions } from "../comments";

const at = "2026-12-11T09:00:00.000Z";
const later = (ms: number) => Date.parse(at) + ms;

describe("timeAgo", () => {
  it("counts minutes, hours and days", () => {
    expect(timeAgo(at, later(20_000))).toBe("Just now");
    expect(timeAgo(at, later(4 * 60_000))).toBe("4m ago");
    expect(timeAgo(at, later(3 * 3_600_000))).toBe("3h ago");
    expect(timeAgo(at, later(50 * 3_600_000))).toBe("2d ago");
  });
});

describe("withMentions", () => {
  it("splits out @mentions", () => {
    expect(withMentions("Can we pull it back? @mara")).toEqual([
      { text: "Can we pull it back? ", mention: false },
      { text: "@mara", mention: true },
    ]);
    expect(withMentions("no mentions")).toEqual([{ text: "no mentions", mention: false }]);
  });
});

describe("initialOf", () => {
  it("takes the first letter, upper case", () => {
    expect(initialOf("jordan")).toBe("J");
    expect(initialOf("  ")).toBe("?");
  });
});
