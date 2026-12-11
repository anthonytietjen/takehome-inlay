import type { GenerationJob } from "@inlay/shared";
import type { JobOutcome } from "./jobId";

/** Share of a job's duration spent queued before refining starts. */
const QUEUED_SHARE = 0.2;
/** A failing job stops at this progress, like a generation that times out partway. */
const FAIL_AT_PROGRESS = 60;
export const TIMEOUT_MESSAGE = "Generation timed out";

/**
 * A job's status at a moment, worked out from how long ago it started:
 * queued, then refining with progress climbing to 100, then done.
 * A failing job stops partway through refining.
 */
export function jobStatusAt(
  outcome: JobOutcome,
  elapsedMs: number,
  durationMs: number,
): Pick<GenerationJob, "status" | "progress" | "error"> {
  const queuedMs = durationMs * QUEUED_SHARE;
  if (elapsedMs < queuedMs) return { status: "queued", progress: 0 };

  const progress = Math.min(
    100,
    Math.floor(((elapsedMs - queuedMs) / (durationMs - queuedMs)) * 100),
  );
  if (outcome === "fail" && progress >= FAIL_AT_PROGRESS) {
    return { status: "failed", progress: FAIL_AT_PROGRESS, error: TIMEOUT_MESSAGE };
  }
  if (progress >= 100) return { status: "done", progress: 100 };
  return { status: "refining", progress };
}
