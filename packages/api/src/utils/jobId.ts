export type JobOutcome = "ok" | "fail";

export type JobRef = { tileId: string; startedAt: number; outcome: JobOutcome };

/**
 * Jobs are stateless: the id carries the tile, start time and planned outcome,
 * so any api instance (e.g. any Vercel function) can report a job's status.
 * Format: job-<tileId>-<startedAt in base 36>-<ok|fail>
 */
export function encodeJobId({ tileId, startedAt, outcome }: JobRef): string {
  return `job-${tileId}-${startedAt.toString(36)}-${outcome}`;
}

/** The job's parts, or null if the id isn't one this api made. */
export function decodeJobId(id: string): JobRef | null {
  const match = id.match(/^job-([a-z0-9]+(?:-[a-z0-9]+)*)-([0-9a-z]+)-(ok|fail)$/);
  if (!match) return null;
  const startedAt = parseInt(match[2]!, 36);
  if (!Number.isFinite(startedAt)) return null;
  return { tileId: match[1]!, startedAt, outcome: match[3] as JobOutcome };
}
