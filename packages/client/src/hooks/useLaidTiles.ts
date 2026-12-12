import {
  ClusterSchema,
  endpoints,
  newStarter,
  newTile,
  TileSchema,
  type Cluster,
  type LaidStarter,
  type LayTileRequest,
  type Starter,
  type Tile,
  type TileKind,
} from "@inlay/shared";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { call } from "../utils/apiClient";

/** Tiles and clusters waiting for the api to confirm them have an id that starts with this. */
const PENDING = "pending-";

export const isPending = (item: { id: string }) => item.id.startsWith(PENDING);

const storageKey = (inlayId: string) => `inlay:${inlayId}:laid`;

const StoredSchema = z.object({ clusters: z.array(ClusterSchema), tiles: z.array(TileSchema) });
const NOTHING: LaidStarter = { clusters: [], tiles: [] };

/** What was laid on this inlay earlier, from the browser. Anything unreadable is dropped. */
function load(inlayId: string): LaidStarter {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey(inlayId)) ?? "null");
    // The first build stored a bare list of tiles.
    const parsed = StoredSchema.safeParse(Array.isArray(raw) ? { clusters: [], tiles: raw } : raw);
    return parsed.success ? parsed.data : NOTHING;
  } catch {
    return NOTHING;
  }
}

/** Marks a draft's ids as pending, cluster links included. */
function asPending({ clusters, tiles }: LaidStarter): LaidStarter {
  const pending = (id: string) => `${PENDING}${id}`;
  return {
    clusters: clusters.map((c) => ({ ...c, id: pending(c.id) })),
    tiles: tiles.map((t) => ({
      ...t,
      id: pending(t.id),
      clusterId:
        t.clusterId && clusters.some((c) => c.id === t.clusterId)
          ? pending(t.clusterId)
          : t.clusterId,
    })),
  };
}

/** What an extruded tile brings: its size, the cluster it joins and its title. */
export type LayExtras = Pick<LayTileRequest, "w" | "h" | "clusterId" | "title">;

export type LaidTiles = {
  clusters: Cluster[];
  tiles: Tile[];
  /** Why the last lay failed, until the next lay or dismiss. */
  error: string | null;
  /**
   * Lays a tile centred on a canvas point. It shows at once and is replaced by the
   * api's tile when it answers, or removed again (with `error` set) if the api refuses.
   * Resolves to the confirmed tile, or null when it was rolled back.
   */
  lay: (kind: TileKind, at: { x: number; y: number }, extra?: LayExtras) => Promise<Tile | null>;
  /** Lays a first-run preset's cluster the same way. Its first plate starts generating. */
  layStarter: (starter: Starter, at: { x: number; y: number }) => Promise<LaidStarter | null>;
  /** True once for a laid image tile that should start generating (then false). */
  takeAutostart: (tileId: string) => boolean;
  dismissError: () => void;
  /** Removes all laid tiles and clusters, back to the seeded inlay. */
  reset: () => void;
};

/**
 * Tiles and clusters the user laid on an inlay. The mock api has no database, so they
 * are kept in the browser (localStorage) and survive a reload; the api validates and
 * stamps each one.
 */
export function useLaidTiles(inlayId: string): LaidTiles {
  const [laid, setLaid] = useState<LaidStarter>(() => load(inlayId));
  const [error, setError] = useState<string | null>(null);
  const autostart = useRef(new Set<string>());

  useEffect(() => {
    const confirmed = {
      clusters: laid.clusters.filter((c) => !isPending(c)),
      tiles: laid.tiles.filter((t) => !isPending(t)),
    };
    if (confirmed.tiles.length === 0) localStorage.removeItem(storageKey(inlayId));
    else localStorage.setItem(storageKey(inlayId), JSON.stringify(confirmed));
  }, [inlayId, laid]);

  /** Shows a draft at once, then swaps in the api's version or rolls the draft back. */
  const commit = useCallback(
    async (
      draft: LaidStarter,
      request: () => Promise<LaidStarter>,
      onConfirmed?: (confirmed: LaidStarter) => void,
    ) => {
      const pending = asPending(draft);
      const ids = new Set([...pending.clusters, ...pending.tiles].map((x) => x.id));
      const without = (all: LaidStarter) => ({
        clusters: all.clusters.filter((c) => !ids.has(c.id)),
        tiles: all.tiles.filter((t) => !ids.has(t.id)),
      });
      setError(null);
      setLaid((all) => ({
        clusters: [...all.clusters, ...pending.clusters],
        tiles: [...all.tiles, ...pending.tiles],
      }));
      try {
        const confirmed = await request();
        onConfirmed?.(confirmed);
        setLaid((all) => {
          const rest = without(all);
          return {
            clusters: [...rest.clusters, ...confirmed.clusters],
            tiles: [...rest.tiles, ...confirmed.tiles],
          };
        });
        return confirmed;
      } catch (e) {
        setLaid(without);
        setError(e instanceof Error ? e.message : "Something went wrong");
        return null;
      }
    },
    [],
  );

  const lay = useCallback(
    async (kind: TileKind, at: { x: number; y: number }, extra: LayExtras = {}) => {
      const body = { kind, ...at, ...extra };
      const confirmed = await commit({ clusters: [], tiles: [newTile(body)] }, async () => ({
        clusters: [],
        tiles: [await call(endpoints.layTile, { params: { id: inlayId }, body })],
      }));
      return confirmed?.tiles[0] ?? null;
    },
    [commit, inlayId],
  );

  const layStarter = useCallback(
    async (starter: Starter, at: { x: number; y: number }) => {
      return commit(
        newStarter({ starter, ...at }),
        () => call(endpoints.layStarter, { params: { id: inlayId }, body: { starter, ...at } }),
        // Before the tiles render, so the plate's tile sees it as it mounts.
        ({ tiles }) => {
          const plate = tiles.find((t) => t.title === "First plate");
          if (plate) autostart.current.add(plate.id);
        },
      );
    },
    [commit, inlayId],
  );

  return {
    ...laid,
    error,
    lay,
    layStarter,
    takeAutostart: useCallback((tileId: string) => autostart.current.delete(tileId), []),
    dismissError: useCallback(() => setError(null), []),
    reset: useCallback(
      () =>
        setLaid((all) => ({
          clusters: all.clusters.filter(isPending),
          tiles: all.tiles.filter(isPending),
        })),
      [],
    ),
  };
}

/** Ids of the tiles laid this session or earlier, so they can wear the New pill. */
export const LaidTileIdsContext = createContext<ReadonlySet<string>>(new Set());

export const useIsLaid = (tileId: string) => useContext(LaidTileIdsContext).has(tileId);

/** Asks once whether a laid image tile should start generating as it appears. */
export const AutostartContext = createContext<(tileId: string) => boolean>(() => false);

export const useAutostart = () => useContext(AutostartContext);
