import { describe, expect, it } from "vitest";
import { jobStatusAt } from "../jobStatus";

const DURATION = 1000; // queued for the first 200ms, then refining for 800ms

describe("jobStatusAt", () => {
  it("starts queued", () => {
    expect(jobStatusAt("ok", 0, DURATION)).toEqual({ status: "queued", progress: 0 });
    expect(jobStatusAt("ok", 199, DURATION)).toEqual({ status: "queued", progress: 0 });
  });

  it("refines with climbing progress", () => {
    expect(jobStatusAt("ok", 200, DURATION)).toEqual({ status: "refining", progress: 0 });
    expect(jobStatusAt("ok", 600, DURATION)).toEqual({ status: "refining", progress: 50 });
  });

  it("finishes done at 100", () => {
    expect(jobStatusAt("ok", 1000, DURATION)).toEqual({ status: "done", progress: 100 });
    expect(jobStatusAt("ok", 99_999, DURATION)).toEqual({ status: "done", progress: 100 });
  });

  it("fails partway with a timeout", () => {
    expect(jobStatusAt("fail", 600, DURATION)).toEqual({ status: "refining", progress: 50 });
    expect(jobStatusAt("fail", 680, DURATION)).toEqual({
      status: "failed",
      progress: 60,
      error: "Generation timed out",
    });
    expect(jobStatusAt("fail", 99_999, DURATION).status).toBe("failed");
  });
});
