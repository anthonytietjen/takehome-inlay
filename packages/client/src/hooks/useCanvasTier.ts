import { createContext, useContext } from "react";
import type { ZoomTier } from "../utils/camera";

export const CanvasTierContext = createContext<ZoomTier>("Interactive");

/**
 * True when tile controls are frozen (spec 08: Read-only and Blueprint tiers).
 * Tiles mark their controls `inert`, so they can't be clicked or reached with Tab.
 */
export function useControlsFrozen() {
  return useContext(CanvasTierContext) !== "Interactive";
}
