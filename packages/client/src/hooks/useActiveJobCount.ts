import type { GenerationJob } from "@inlay/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

const isActive = (job: GenerationJob | undefined) =>
  job?.status === "queued" || job?.status === "refining";

/** How many generation jobs are running, read from the job queries in the cache. */
export function useActiveJobCount(): number {
  const cache = useQueryClient().getQueryCache();
  const subscribe = useCallback((onChange: () => void) => cache.subscribe(onChange), [cache]);
  return useSyncExternalStore(
    subscribe,
    () =>
      cache
        .findAll({ queryKey: ["job"] })
        .filter((q) => isActive(q.state.data as GenerationJob | undefined)).length,
  );
}
