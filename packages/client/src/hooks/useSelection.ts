import { createContext, useContext } from "react";

/** Ids of the selected tiles (the Lasso, S, ⇧ click or ⌘A), which wear the Selected state. */
export const SelectedTileIdsContext = createContext<ReadonlySet<string>>(new Set());

export const useIsSelected = (tileId: string) => useContext(SelectedTileIdsContext).has(tileId);
