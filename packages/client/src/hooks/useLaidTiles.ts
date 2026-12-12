import {
  ClusterSchema,
  CommentSchema,
  endpoints,
  LinkSchema,
  newCluster,
  newStarter,
  newTile,
  TileSchema,
  type Cluster,
  type Comment,
  type LaidStarter,
  type Link,
  type LayTileRequest,
  type Starter,
  type Tile,
  type TileKind,
} from "@inlay/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { ApiError, call } from "../utils/apiClient";
import { trackWrite } from "./useSync";

/** What a cluster made by extruding from a floating tile is called. */
export const NEW_CLUSTER_NAME = "Untitled cluster";

/** Tiles and clusters waiting for the api to confirm them have an id that starts with this. */
const PENDING = "pending-";

export const isPending = (item: { id: string }) => item.id.startsWith(PENDING);

const storageKey = (inlayId: string) => `inlay:${inlayId}:laid`;

const StoredSchema = z.object({
  clusters: z.array(ClusterSchema),
  tiles: z.array(TileSchema),
  /** Seeded tiles deleted on this inlay. */
  removed: z.array(z.string()).default([]),
  /** Filaments drawn on this inlay. */
  links: z.array(LinkSchema).default([]),
  /** Seeded filaments cut on this inlay. */
  unlinked: z.array(z.string()).default([]),
  /** Where moved tiles now sit, by tile id. */
  moved: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).default({}),
  /** Comment threads started here, and seeded ones with replies, by id. */
  threads: z.array(CommentSchema).default([]),
  /** Ids of resolved threads. */
  resolved: z.array(z.string()).default([]),
  /** Tiles that joined a cluster after they were laid (a floating tile extruded from), by id. */
  joined: z.record(z.string(), z.string()).default({}),
});
type Edits = z.infer<typeof StoredSchema>;
const NOTHING: Edits = {
  clusters: [],
  tiles: [],
  removed: [],
  links: [],
  unlinked: [],
  moved: {},
  threads: [],
  resolved: [],
  joined: {},
};

/** A tile's position, before or after a move. */
export type Placement = { id: string; x: number; y: number };

/** The edits made to this inlay earlier, from the browser. Anything unreadable is dropped. */
function load(inlayId: string): Edits {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey(inlayId)) ?? "null");
    // The first build stored a bare list of tiles.
    const parsed = StoredSchema.safeParse(Array.isArray(raw) ? { clusters: [], tiles: raw } : raw);
    return parsed.success ? parsed.data : NOTHING;
  } catch {
    return NOTHING;
  }
}

/** One layout change on the spatial undo stack (spec 12). */
export type Change =
  | {
      kind: "add";
      clusters: Cluster[];
      tiles: Tile[];
      /** Tiles already on the canvas that join one of the new clusters, by id. */
      joined?: Record<string, string>;
    }
  | { kind: "remove"; tile: Tile; laid: boolean }
  | { kind: "link"; link: Link }
  | { kind: "unlink"; link: Link; seeded: boolean }
  | { kind: "move"; name: string; before: Placement[]; after: Placement[] }
  | { kind: "comment"; thread: Comment }
  | { kind: "resolve"; thread: Comment }
  /** Several changes as one step (deleting a selection). Undone in reverse. */
  | { kind: "batch"; name: string; changes: Change[] };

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
  lay: (
    kind: TileKind,
    at: { x: number; y: number },
    extra?: LayExtras,
    /** A floating tile extruded from: it and the new tile become a new cluster. */
    joins?: string,
  ) => Promise<Tile | null>;
  /** Lays a first-run preset's cluster the same way. Its first plate starts generating. */
  layStarter: (starter: Starter, at: { x: number; y: number }) => Promise<LaidStarter | null>;
  /** True once for a laid image tile that should start generating (then false). */
  takeAutostart: (tileId: string) => boolean;
  dismissError: () => void;
  /** Ids of seeded tiles that were deleted, so the canvas leaves them out. */
  removed: ReadonlySet<string>;
  /** Filaments drawn by the user. */
  links: Link[];
  /** Ids of seeded filaments that were cut. */
  unlinked: ReadonlySet<string>;
  /** Draws a filament from one tile to another. */
  link: (from: string, to: string) => Link;
  /** Cuts a filament, drawn or seeded. */
  unlink: (link: Link) => void;
  /** Comment threads started here, and seeded ones with replies (these replace the seeded copy). */
  threads: Comment[];
  /** Ids of resolved threads, which the canvas leaves out. */
  resolved: ReadonlySet<string>;
  /** Starts a thread: one step on the undo stack. */
  comment: (thread: Comment) => void;
  /** Adds a message to a thread (not an undo step: it's a tile's local edit, spec 12). */
  reply: (thread: Comment, author: string, text: string) => void;
  /** Resolves a thread, hiding it: one step on the undo stack. */
  resolve: (thread: Comment) => void;
  /** Tiles that joined a new cluster after they were laid: their cluster, by tile id. */
  joined: Readonly<Record<string, string>>;
  /** Where moved tiles sit now, by tile id. */
  moved: Readonly<Record<string, { x: number; y: number }>>;
  /** Moves tiles (a cluster or one tile, named for the notice) from one placement to another. */
  move: (name: string, before: Placement[], after: Placement[]) => void;
  /** Deletes a tile: a laid one goes, a seeded one is hidden. */
  remove: (tile: Tile) => void;
  /** Deletes several tiles as one undo step, named for the notice ("2 tiles"). */
  removeAll: (tiles: Tile[], name: string) => void;
  /** Undoes the last layout change, returning it (or null when there's none). */
  undo: () => Change | null;
  /** Redoes the last undone change. */
  redo: () => Change | null;
  /** True when there's something on the canvas to reset. */
  edited: boolean;
  /** Removes all laid tiles and deletions, back to the seeded inlay. */
  reset: () => void;
};

/** What a change is called in a "Couldn't save …" message. */
const CHANGE_NAMES: Record<Change["kind"], string> = {
  add: "the change",
  remove: "the delete",
  link: "the filament",
  unlink: "the filament",
  move: "the move",
  comment: "the comment",
  resolve: "the comment",
  batch: "the change",
};

/**
 * The api requests that save a change, done (forwards) or undone. Undo sends the
 * opposite request: an undone delete restores the tile, an undone link cuts it.
 * Tiles still waiting for the api to confirm them are left out.
 */
export function requestsFor(
  inlayId: string,
  change: Change,
  forwards: boolean,
): (() => Promise<unknown>)[] {
  const params = (id: string) => ({ params: { id } });
  const drawLink = (link: Link) => () =>
    call(endpoints.addLink, { ...params(inlayId), body: link });
  const cutLink = (link: Link) => () => call(endpoints.deleteLink, params(link.id));
  switch (change.kind) {
    case "add":
      return [...change.tiles]
        .filter((t) => !isPending(t))
        .map(
          (t) => () => call(forwards ? endpoints.restoreTile : endpoints.deleteTile, params(t.id)),
        );
    case "remove":
      return [
        () => call(forwards ? endpoints.deleteTile : endpoints.restoreTile, params(change.tile.id)),
      ];
    case "link":
      return [forwards ? drawLink(change.link) : cutLink(change.link)];
    case "unlink":
      return [forwards ? cutLink(change.link) : drawLink(change.link)];
    case "move":
      return (forwards ? change.after : change.before)
        .filter((p) => !isPending(p))
        .map(
          ({ id, x, y }) =>
            () =>
              call(endpoints.moveTile, { ...params(id), body: { x, y } }),
        );
    case "comment":
      return [
        forwards
          ? () => call(endpoints.addComment, { ...params(inlayId), body: change.thread })
          : () => call(endpoints.deleteComment, params(change.thread.id)),
      ];
    case "resolve":
      return [
        () =>
          call(endpoints.updateComment, {
            ...params(change.thread.id),
            body: { resolved: forwards },
          }),
      ];
    case "batch":
      return change.changes.flatMap((step) => requestsFor(inlayId, step, forwards));
  }
}

/**
 * True when the api turned the edit down (a 4xx such as 400 or 404), so it should be
 * rolled back. Offline, rate limited or a server error: the edit stays in the browser.
 */
export const refused = (e: unknown) =>
  e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429;

/** Sends requests together; resolves to the first refusal, or null. */
async function send(requests: (() => Promise<unknown>)[]): Promise<ApiError | null> {
  if (requests.length === 0 || !navigator.onLine) return null;
  const results = await trackWrite(Promise.allSettled(requests.map((request) => request())));
  for (const result of results)
    if (result.status === "rejected" && refused(result.reason)) return result.reason as ApiError;
  return null;
}

/**
 * The user's layout edits to an inlay: tiles and clusters they laid, and seeded tiles
 * they deleted, with a spatial undo stack (spec 12). The mock api has no database, so
 * edits are kept in the browser (localStorage) and survive a reload. The api checks and
 * stamps each edit (laid tiles, moves, deletes, filaments and comments): an edit shows at
 * once, and one the api refuses is rolled back with the reason. The undo stack lasts the
 * session.
 */
export function useLaidTiles(inlayId: string): LaidTiles {
  const [laid, setLaid] = useState<Edits>(() => load(inlayId));
  const history = useRef<{ undo: Change[]; redo: Change[] }>({ undo: [], redo: [] });
  const [error, setError] = useState<string | null>(null);
  const autostart = useRef(new Set<string>());

  useEffect(() => {
    const confirmed = {
      clusters: laid.clusters.filter((c) => !isPending(c)),
      tiles: laid.tiles.filter((t) => !isPending(t)),
      removed: laid.removed,
      links: laid.links,
      unlinked: laid.unlinked,
      moved: laid.moved,
      threads: laid.threads,
      resolved: laid.resolved,
      joined: Object.fromEntries(
        Object.entries(laid.joined).filter(([, clusterId]) => !clusterId.startsWith(PENDING)),
      ),
    };
    if (
      confirmed.tiles.length === 0 &&
      confirmed.removed.length === 0 &&
      confirmed.links.length === 0 &&
      confirmed.unlinked.length === 0 &&
      Object.keys(confirmed.moved).length === 0 &&
      confirmed.threads.length === 0 &&
      confirmed.resolved.length === 0 &&
      Object.keys(confirmed.joined).length === 0
    )
      localStorage.removeItem(storageKey(inlayId));
    else localStorage.setItem(storageKey(inlayId), JSON.stringify(confirmed));
  }, [inlayId, laid]);

  /** Shows a draft at once, then swaps in the api's version or rolls the draft back. */
  const commit = useCallback(
    async (
      draft: LaidStarter,
      request: () => Promise<LaidStarter>,
      onConfirmed?: (confirmed: LaidStarter) => void,
      /** Tiles on the canvas that join the draft's cluster. */
      join: string[] = [],
    ) => {
      const pending = asPending(draft);
      const ids = new Set([...pending.clusters, ...pending.tiles].map((x) => x.id));
      const joinTo = (clusterId: string | undefined) =>
        clusterId ? Object.fromEntries(join.map((id) => [id, clusterId])) : {};
      const without = (all: Edits) => ({
        ...all,
        clusters: all.clusters.filter((c) => !ids.has(c.id)),
        tiles: all.tiles.filter((t) => !ids.has(t.id)),
        joined: Object.fromEntries(Object.entries(all.joined).filter(([id]) => !join.includes(id))),
      });
      setError(null);
      setLaid((all) => ({
        ...all,
        clusters: [...all.clusters, ...pending.clusters],
        tiles: [...all.tiles, ...pending.tiles],
        joined: { ...all.joined, ...joinTo(pending.clusters[0]?.id) },
      }));
      try {
        const confirmed = await trackWrite(request());
        onConfirmed?.(confirmed);
        // A new change clears what was undone (spec 12: the spatial stack).
        const joined = joinTo(confirmed.clusters[0]?.id);
        history.current = {
          undo: [...history.current.undo, { kind: "add", ...confirmed, joined }],
          redo: [],
        };
        setLaid((all) => {
          const rest = without(all);
          return {
            ...rest,
            clusters: [...rest.clusters, ...confirmed.clusters],
            tiles: [...rest.tiles, ...confirmed.tiles],
            joined: { ...rest.joined, ...joined },
          };
        });
        return confirmed;
      } catch (e) {
        setLaid(without);
        setError(
          `Couldn't lay the tile. ${e instanceof Error ? e.message : "Something went wrong"}`,
        );
        return null;
      }
    },
    [],
  );

  const lay = useCallback(
    async (kind: TileKind, at: { x: number; y: number }, extra: LayExtras = {}, joins?: string) => {
      const body = { kind, ...at, ...extra };
      if (!joins) {
        const confirmed = await commit({ clusters: [], tiles: [newTile(body)] }, async () => ({
          clusters: [],
          tiles: [await call(endpoints.layTile, { params: { id: inlayId }, body })],
        }));
        return confirmed?.tiles[0] ?? null;
      }
      // Extruded from a floating tile: the two become a cluster (spec 04).
      const draft = newCluster(NEW_CLUSTER_NAME);
      const confirmed = await commit(
        { clusters: [draft], tiles: [newTile({ ...body, clusterId: draft.id })] },
        async () => {
          const cluster = await call(endpoints.createCluster, {
            params: { id: inlayId },
            body: { name: NEW_CLUSTER_NAME, tileIds: [joins] },
          });
          const tile = await call(endpoints.layTile, {
            params: { id: inlayId },
            body: { ...body, clusterId: cluster.id },
          });
          return { clusters: [cluster], tiles: [tile] };
        },
        undefined,
        [joins],
      );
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

  /** Applies a change forwards (do, redo) or backwards (undo). */
  const apply = (change: Change, forwards: boolean) => {
    const toggle = <T>(list: T[], item: T, keep: boolean, same: (x: T) => boolean) =>
      keep ? [...list, item] : list.filter((x) => !same(x));
    switch (change.kind) {
      case "add": {
        const ids = new Set([...change.clusters, ...change.tiles].map((x) => x.id));
        const joined = change.joined ?? {};
        setLaid((all) =>
          forwards
            ? {
                ...all,
                clusters: [...all.clusters, ...change.clusters],
                tiles: [...all.tiles, ...change.tiles],
                joined: { ...all.joined, ...joined },
              }
            : {
                ...all,
                clusters: all.clusters.filter((c) => !ids.has(c.id)),
                tiles: all.tiles.filter((t) => !ids.has(t.id)),
                joined: Object.fromEntries(
                  Object.entries(all.joined).filter(([id]) => !(id in joined)),
                ),
              },
        );
        return;
      }
      case "batch": {
        const steps = forwards ? change.changes : [...change.changes].reverse();
        for (const step of steps) apply(step, forwards);
        return;
      }
      case "remove": {
        const { tile } = change;
        // A laid tile leaves the list; a seeded one joins the deleted ids.
        setLaid((all) =>
          change.laid
            ? { ...all, tiles: toggle(all.tiles, tile, !forwards, (t) => t.id === tile.id) }
            : { ...all, removed: toggle(all.removed, tile.id, forwards, (id) => id === tile.id) },
        );
        return;
      }
      case "comment": {
        const { thread } = change;
        setLaid((all) => ({
          ...all,
          threads: toggle(all.threads, thread, forwards, (t) => t.id === thread.id),
        }));
        return;
      }
      case "resolve": {
        const { id } = change.thread;
        setLaid((all) => ({
          ...all,
          resolved: toggle(all.resolved, id, forwards, (r) => r === id),
        }));
        return;
      }
      case "move": {
        const to = forwards ? change.after : change.before;
        setLaid((all) => ({
          ...all,
          moved: { ...all.moved, ...Object.fromEntries(to.map(({ id, x, y }) => [id, { x, y }])) },
        }));
        return;
      }
      case "link":
      case "unlink": {
        const { link } = change;
        const drawn = (change.kind === "link") === forwards;
        setLaid((all) =>
          change.kind === "unlink" && change.seeded
            ? { ...all, unlinked: toggle(all.unlinked, link.id, forwards, (id) => id === link.id) }
            : { ...all, links: toggle(all.links, link, drawn, (l) => l.id === link.id) },
        );
      }
    }
  };

  /**
   * Saves a change (or its undo) to the api. If the api refuses it, the change is
   * rolled back here, taken off the undo stacks, and the reason shown.
   */
  const sync = (change: Change, forwards: boolean) => {
    void send(requestsFor(inlayId, change, forwards)).then((refusal) => {
      if (!refusal) return;
      apply(change, !forwards);
      const keep = (list: Change[]) => list.filter((c) => c !== change);
      history.current = { undo: keep(history.current.undo), redo: keep(history.current.redo) };
      const what = CHANGE_NAMES[change.kind];
      setError(`Couldn't ${forwards ? "save" : "undo"} ${what}. ${refusal.message}`);
    });
  };

  /** Records a change as the newest on the stack, clearing what was undone, and applies it. */
  const perform = (change: Change) => {
    history.current = { undo: [...history.current.undo, change], redo: [] };
    apply(change, true);
    sync(change, true);
  };

  const removed = useMemo(() => new Set(laid.removed), [laid.removed]);
  const unlinked = useMemo(() => new Set(laid.unlinked), [laid.unlinked]);
  const resolved = useMemo(() => new Set(laid.resolved), [laid.resolved]);

  return {
    clusters: laid.clusters,
    tiles: laid.tiles,
    removed,
    links: laid.links,
    unlinked,
    threads: laid.threads,
    resolved,
    comment: (thread: Comment) => perform({ kind: "comment", thread }),
    reply: (thread: Comment, author: string, text: string) => {
      const now = new Date();
      const message = {
        id: `${thread.id}-${now.getTime().toString(36)}`,
        author,
        text,
        at: now.toISOString(),
      };
      const withMessage = (keep: boolean) =>
        setLaid((all) => {
          const current = all.threads.find((t) => t.id === thread.id) ?? thread;
          const messages = keep
            ? [...current.messages, message]
            : current.messages.filter((m) => m.id !== message.id);
          const next = { ...current, messages };
          return { ...all, threads: [...all.threads.filter((t) => t.id !== thread.id), next] };
        });
      withMessage(true);
      void send([
        () => call(endpoints.addMessage, { params: { id: thread.id }, body: message }),
      ]).then((refusal) => {
        if (!refusal) return;
        withMessage(false);
        setError(`Couldn't send the reply. ${refusal.message}`);
      });
    },
    resolve: (thread: Comment) => perform({ kind: "resolve", thread }),
    moved: laid.moved,
    joined: laid.joined,
    move: (name: string, before: Placement[], after: Placement[]) =>
      perform({ kind: "move", name, before, after }),
    edited:
      laid.threads.length > 0 ||
      laid.resolved.length > 0 ||
      Object.keys(laid.moved).length > 0 ||
      laid.tiles.length > 0 ||
      laid.removed.length > 0 ||
      laid.links.length > 0 ||
      laid.unlinked.length > 0 ||
      Object.keys(laid.joined).length > 0,
    remove: (tile: Tile) => {
      if (isPending(tile)) return;
      perform({ kind: "remove", tile, laid: laid.tiles.some((t) => t.id === tile.id) });
    },
    removeAll: (tiles: Tile[], name: string) => {
      const changes: Change[] = tiles
        .filter((t) => !isPending(t))
        .map((tile) => ({ kind: "remove", tile, laid: laid.tiles.some((t) => t.id === tile.id) }));
      if (changes.length > 0) perform({ kind: "batch", name, changes });
    },
    link: (from: string, to: string) => {
      const link = { id: `link-${Date.now().toString(36)}-${from}-${to}`, from, to };
      perform({ kind: "link", link });
      return link;
    },
    unlink: (link: Link) =>
      perform({ kind: "unlink", link, seeded: !laid.links.some((l) => l.id === link.id) }),
    undo: () => {
      const change = history.current.undo.pop();
      if (!change) return null;
      history.current.redo.push(change);
      apply(change, false);
      sync(change, false);
      return change;
    },
    redo: () => {
      const change = history.current.redo.pop();
      if (!change) return null;
      history.current.undo.push(change);
      apply(change, true);
      sync(change, true);
      return change;
    },
    error,
    lay,
    layStarter,
    takeAutostart: useCallback((tileId: string) => autostart.current.delete(tileId), []),
    dismissError: useCallback(() => setError(null), []),
    reset: useCallback(() => {
      history.current = { undo: [], redo: [] };
      setLaid((all) => ({
        clusters: all.clusters.filter(isPending),
        tiles: all.tiles.filter(isPending),
        removed: [],
        links: [],
        unlinked: [],
        moved: {},
        threads: [],
        resolved: [],
        joined: {},
      }));
    }, []),
  };
}

/** Ids of the tiles laid this session or earlier, so they can wear the New pill. */
export const LaidTileIdsContext = createContext<ReadonlySet<string>>(new Set());

export const useIsLaid = (tileId: string) => useContext(LaidTileIdsContext).has(tileId);

/** Asks once whether a laid image tile should start generating as it appears. */
export const AutostartContext = createContext<(tileId: string) => boolean>(() => false);

export const useAutostart = () => useContext(AutostartContext);
