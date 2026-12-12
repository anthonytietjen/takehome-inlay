import type { GenerationJob as Job } from "@inlay/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { jobTile } from "../utils/radar";

/**
 * Each tile's latest generation status, read from the polled jobs in the query cache
 * (a job id names its tile), so views beyond the tile itself (the radar) can show it.
 */
export function useJobStates(): ReadonlyMap<string, Job["status"]> {
  const cache = useQueryClient().getQueryCache();
  const [states, setStates] = useState<ReadonlyMap<string, Job["status"]>>(new Map());
  useEffect(() => {
    const read = () => {
      const latest = new Map<string, { at: number; status: Job["status"] }>();
      for (const q of cache.findAll({ queryKey: ["job"] })) {
        const job = q.state.data as Job | undefined;
        const ref = job && jobTile(job.id);
        if (!job || !ref) continue;
        const seen = latest.get(ref.tileId);
        if (!seen || ref.startedAt >= seen.at)
          latest.set(ref.tileId, { at: ref.startedAt, status: job.status });
      }
      const next = new Map([...latest].map(([id, { status }]) => [id, status]));
      setStates((prev) =>
        prev.size === next.size && [...next].every(([id, s]) => prev.get(id) === s) ? prev : next,
      );
    };
    read();
    return cache.subscribe(read);
  }, [cache]);
  return states;
}
