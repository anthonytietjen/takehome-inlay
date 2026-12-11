import { IdSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { decodeJobId, encodeJobId } from "../jobId";

describe("job ids", () => {
  const ref = {
    tileId: "chamber-plate-02",
    startedAt: 1_765_440_000_000,
    outcome: "fail" as const,
  };

  it("round-trips the tile, start time and outcome", () => {
    expect(decodeJobId(encodeJobId(ref))).toEqual(ref);
  });

  it("is a valid shared id", () => {
    expect(IdSchema.safeParse(encodeJobId(ref)).success).toBe(true);
  });

  it("rejects ids it didn't make", () => {
    expect(decodeJobId("not-a-job")).toBeNull();
    expect(decodeJobId("job-tile-abc-maybe")).toBeNull();
  });
});
