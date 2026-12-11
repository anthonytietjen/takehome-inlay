import { describe, expect, it } from "vitest";
import { getClientIp } from "../getClientIp";

describe("getClientIp", () => {
  it("uses the first address in x-forwarded-for", () => {
    expect(getClientIp("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
  });

  it('falls back to "local" without the header', () => {
    expect(getClientIp(undefined)).toBe("local");
    expect(getClientIp("")).toBe("local");
  });
});
