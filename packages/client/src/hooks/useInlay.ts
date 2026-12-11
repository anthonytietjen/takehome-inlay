import { endpoints } from "@inlay/shared";
import { useQuery } from "@tanstack/react-query";
import { call } from "../utils/apiClient";

/** Loads one inlay with its clusters and tiles. Errors show at once with a Retry button. */
export function useInlay(id: string) {
  return useQuery({
    queryKey: ["inlay", id],
    queryFn: () => call(endpoints.getInlay, { params: { id } }),
    retry: false,
  });
}
