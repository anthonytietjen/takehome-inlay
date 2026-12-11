export type LatencyRange = { min: number; max: number };

/**
 * Parses MOCK_LATENCY_MS: a range ("200-800"), a fixed delay ("300") or "0" for none.
 * Falls back to the default range when unset or invalid.
 */
export function parseLatencyRange(
  value: string | undefined,
  fallback: LatencyRange = { min: 200, max: 800 },
): LatencyRange {
  const match = value?.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!match) return fallback;
  const min = Number(match[1]);
  const max = match[2] === undefined ? min : Number(match[2]);
  return max >= min ? { min, max } : fallback;
}

/** A random delay within the range, in whole milliseconds. */
export function pickLatency({ min, max }: LatencyRange, random = Math.random): number {
  return Math.round(min + random() * (max - min));
}
