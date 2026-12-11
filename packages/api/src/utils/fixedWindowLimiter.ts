export type LimitResult =
  { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number };

/**
 * Counts requests per key in fixed time windows, in memory.
 * On Vercel each function instance keeps its own counts.
 */
export function createFixedWindowLimiter({
  limit,
  windowMs,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}) {
  const windows = new Map<string, { start: number; count: number }>();

  return function check(key: string): LimitResult {
    const time = now();
    let entry = windows.get(key);
    if (!entry || time - entry.start >= windowMs) {
      // Drop expired windows so the map doesn't grow without bound.
      for (const [k, w] of windows) if (time - w.start >= windowMs) windows.delete(k);
      entry = { start: time, count: 0 };
      windows.set(key, entry);
    }
    if (entry.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((entry.start + windowMs - time) / 1000),
      };
    }
    entry.count += 1;
    return { allowed: true, remaining: limit - entry.count };
  };
}
