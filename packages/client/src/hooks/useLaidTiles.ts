import { endpoints, newTile, TileSchema, type Tile, type TileKind } from "@inlay/shared";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { call } from "../utils/apiClient";

/** Tiles waiting for the api to confirm them have an id that starts with this. */
const PENDING = "pending-";

export const isPending = (tile: Pick<Tile, "id">) => tile.id.startsWith(PENDING);

const storageKey = (inlayId: string) => `inlay:${inlayId}:laid`;

/** The tiles laid on this inlay earlier, from the browser. Anything unreadable is dropped. */
function load(inlayId: string): Tile[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey(inlayId)) ?? "[]");
    const parsed = TileSchema.array().safeParse(raw);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export type LaidTiles = {
  tiles: Tile[];
  /** Why the last lay failed, until the next lay or dismiss. */
  error: string | null;
  /**
   * Lays a tile centred on a canvas point. It shows at once and is replaced by the
   * api's tile when it answers, or removed again (with `error` set) if the api refuses.
   * Resolves to the confirmed tile, or null when it was rolled back.
   */
  lay: (kind: TileKind, at: { x: number; y: number }) => Promise<Tile | null>;
  dismissError: () => void;
  /** Removes all laid tiles, back to the seeded board. */
  reset: () => void;
};

/**
 * Tiles the user laid on an inlay. The mock api has no database, so laid tiles are
 * kept in the browser (localStorage) and survive a reload; the api validates and
 * stamps each one.
 */
export function useLaidTiles(inlayId: string): LaidTiles {
  const [tiles, setTiles] = useState<Tile[]>(() => load(inlayId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const confirmed = tiles.filter((t) => !isPending(t));
    if (confirmed.length === 0) localStorage.removeItem(storageKey(inlayId));
    else localStorage.setItem(storageKey(inlayId), JSON.stringify(confirmed));
  }, [inlayId, tiles]);

  const lay = useCallback(
    async (kind: TileKind, at: { x: number; y: number }) => {
      const draft = newTile({ kind, ...at });
      const pendingId = `${PENDING}${draft.id}`;
      setError(null);
      setTiles((all) => [...all, { ...draft, id: pendingId }]);
      try {
        const tile = await call(endpoints.layTile, {
          params: { id: inlayId },
          body: { kind, ...at },
        });
        setTiles((all) => all.map((t) => (t.id === pendingId ? tile : t)));
        return tile;
      } catch (e) {
        setTiles((all) => all.filter((t) => t.id !== pendingId));
        setError(e instanceof Error ? e.message : "Something went wrong");
        return null;
      }
    },
    [inlayId],
  );

  return {
    tiles,
    error,
    lay,
    dismissError: useCallback(() => setError(null), []),
    reset: useCallback(() => setTiles((all) => all.filter(isPending)), []),
  };
}

/** Ids of the tiles laid this session or earlier, so they can wear the New pill. */
export const LaidTileIdsContext = createContext<ReadonlySet<string>>(new Set());

export const useIsLaid = (tileId: string) => useContext(LaidTileIdsContext).has(tileId);
