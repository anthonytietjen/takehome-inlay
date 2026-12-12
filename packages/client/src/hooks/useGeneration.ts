import { endpoints, type GenerationJob } from "@inlay/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../utils/apiClient";
import { trackWrite } from "./useSync";

/** How often a running job is polled. */
export const POLL_MS = 500;

const isFinished = (job: GenerationJob | undefined) =>
  job?.status === "done" || job?.status === "failed";

/**
 * Starts image generation for one tile and polls the job until it finishes.
 * Retry after a failed job passes its id as retryOf, so the api knows it is a retry.
 */
export function useGeneration(tileId: string) {
  const [jobId, setJobId] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: (retryOf?: string) =>
      trackWrite(
        call(endpoints.generateTile, {
          params: { id: tileId },
          body: retryOf ? { retryOf } : {},
        }),
      ),
    onSuccess: (job) => setJobId(job.id),
  });

  const poll = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => call(endpoints.getJob, { params: { id: jobId! } }),
    enabled: jobId !== null,
    // The job from the POST shows at once; polling takes over from there.
    initialData: start.data?.id === jobId ? start.data : undefined,
    refetchInterval: (query) => (isFinished(query.state.data) ? false : POLL_MS),
    retry: false,
  });

  const job = jobId ? poll.data : undefined;

  return {
    job,
    /** Starting or polling failed (e.g. rate limited or offline), not the job itself. */
    error: start.error ?? poll.error,
    isStarting: start.isPending,
    generate: () => {
      start.reset();
      start.mutate(job?.status === "failed" ? job.id : undefined);
    },
  };
}
