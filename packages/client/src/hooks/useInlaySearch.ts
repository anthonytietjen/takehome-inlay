import { endpoints } from "@inlay/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { call } from "../utils/apiClient";

/** Results the api returns at most; the omnibar shows them all. */
export const SEARCH_LIMIT = 20;

/** `value`, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Searches an inlay on the api (`GET /api/inlays/:id/search?q=&limit=`) as the query
 * settles. The last results stay up while the next ones load; a stale request is
 * cancelled. Errors show at once, without retries.
 */
export function useInlaySearch(inlayId: string, query: string) {
  const q = useDebounced(query.trim(), 150);
  const search = useQuery({
    queryKey: ["search", inlayId, q],
    queryFn: ({ signal }) =>
      call(endpoints.searchInlay, {
        params: { id: inlayId },
        query: { q, limit: SEARCH_LIMIT },
        signal,
      }),
    enabled: q !== "",
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });
  return {
    ...search,
    /** True until results for the query as typed have arrived (or failed). */
    busy: query.trim() !== q || search.isFetching,
  };
}
