import { createContext, useContext } from "react";
import type { DeckSettings } from "../utils/grade";

export type ClusterGrades = {
  /** The live deck settings for a cluster, if it has a deck. */
  get: (clusterId: string) => DeckSettings | undefined;
  update: (clusterId: string, patch: Partial<DeckSettings>) => void;
};

export const ClusterGradeContext = createContext<ClusterGrades>({
  get: () => undefined,
  update: () => {},
});

/** Live deck settings for a cluster. Changes are local to the session (not saved yet). */
export function useClusterGrade(clusterId: string | null) {
  const grades = useContext(ClusterGradeContext);
  return {
    settings: clusterId ? grades.get(clusterId) : undefined,
    update: (patch: Partial<DeckSettings>) => clusterId && grades.update(clusterId, patch),
  };
}
