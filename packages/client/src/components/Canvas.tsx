import {
  STARTER_NAMES,
  type InlayDetail,
  type Starter,
  type Cluster,
  type Comment,
  type Link,
  type Tile,
  type TileKind,
} from "@inlay/shared";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { CanvasTierContext } from "../hooks/useCanvasTier";
import { useCamera } from "../hooks/useCamera";
import {
  AutostartContext,
  isPending,
  LaidTileIdsContext,
  type Change,
  type LaidTiles,
} from "../hooks/useLaidTiles";
import { ClusterGradeContext, type ClusterGrades } from "../hooks/useClusterGrade";
import type { DeckSettings } from "../utils/grade";
import { tierOf } from "../utils/camera";
import { boundsOf, relativeTo, type Rect } from "../utils/layout";
import {
  ARROW_SIDES,
  dragGhost,
  freeSides,
  ghostFor,
  ghostLabel,
  MIN_EXTENT,
  roomToward,
  type Side,
} from "../utils/extrude";
import { ARROW_DIRECTIONS, nextInDirection, type Direction } from "../utils/spatialNav";
import { CameraReadout } from "./CameraReadout";
import { ExtrudeBeads, ExtrudeGhost, ExtrudePicker } from "./Extrude";
import { DockingPorts, FilamentLayer, type FilamentDraft } from "./Filaments";
import { linkBetween, nearestPort, type Port } from "../utils/filaments";
import { blocked, bodyOf, MOVE_STEP, shifted } from "../utils/move";
import { FirstRun } from "./FirstRun";
import { Omnibar, type SearchChoice } from "./Omnibar";
import { RadialMenu, type PetalPick } from "./RadialMenu";
import { CommentCard, CommentPin, ME } from "./Comments";
import { Dock, type Tool } from "./Dock";
import { Radar } from "./Radar";
import { OffscreenMarkers } from "./OffscreenMarkers";
import { useJobStates } from "../hooks/useJobStates";
import { viewOf } from "../utils/radar";
import { lassoed, loopPath, selectionName } from "../utils/lasso";
import { SelectedTileIdsContext } from "../hooks/useSelection";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { TileCard } from "./TileCard";

/** Cluster padding (spec 01: 24). */
const CLUSTER_PADDING = 24;
/** The cluster label sits this far above its bed. */
const LABEL_OFFSET = 34;
/** The dot grid's spacing at 100% (spec 03: 30px). */
const GRID = 30;

const position = ({ x, y, w, h }: Rect) => ({ left: x, top: y, width: w, height: h });

/** What Enter can go into inside a tile. */
const FOCUSABLE = "button:not(:disabled), input:not(:disabled), a[href]";

/** Right-clicks and long-presses on these don't open the radial menu. */
/** The open card's id while a new comment has no thread yet. */
const DRAFT = "draft";

const NO_MENU = ".tile, .cluster-label, .comment-card, button, input, textarea, a";
/** A touch held this long without moving opens the radial menu (phones have no right-click). */
const LONG_PRESS_MS = 500;

/** Where the radial menu opened: in the window, and the canvas point a tile will centre on. */
type MenuAt = { x: number; y: number; canvas: { x: number; y: number }; viaKeyboard: boolean };

/** An extrusion in progress: the ghost against the parent's edge, waiting for a kind. */
type Extrusion = {
  side: Side;
  /** Dragging: the ghost follows the pointer. Choosing: the kind pills are up. */
  phase: "dragging" | "choosing";
  ghost: Rect;
  /** The live readout while dragging, e.g. "Pulling: 74 × 126". */
  label?: string;
  clusterId: string | null;
  /** The tile it was pulled from: a floating one joins the new tile in a new cluster. */
  parentId: string;
  viaKeyboard: boolean;
  /** The ghost's centre in window coordinates, where the picker sits. */
  at: { x: number; y: number };
};

/** A dragged ghost snaps to a ratio within this many screen pixels (spec 04 frame 03). */
const SNAP_PX = 12;

/** What undoing (or redoing) a change did, for the notice. Titles come from `titleOf`. */
function describe(change: Change, undone: boolean, titleOf: (id: string) => string) {
  const linked = (link: Link) => `Linked: ${titleOf(link.from)} → ${titleOf(link.to)}`;
  const cut = (link: Link) => `Unlinked ${titleOf(link.from)} and ${titleOf(link.to)}`;
  switch (change.kind) {
    case "add": {
      const what = change.clusters[0]?.name ?? change.tiles.map((t) => t.title).join(", ");
      return `${undone ? "Undid" : "Redid"}: ${what}`;
    }
    case "remove":
      return `${undone ? "Restored" : "Deleted"} ${change.tile.title}`;
    case "batch":
      return `${undone ? "Restored" : "Deleted"} ${change.name}`;
    case "move":
      return `${undone ? "Moved back" : "Moved"} ${change.name}`;
    case "comment":
      return undone ? "Took back the comment" : "Put back the comment";
    case "resolve":
      return undone ? "Reopened the comment" : "Resolved the comment";
    case "link":
      return undone ? cut(change.link) : linked(change.link);
    case "unlink":
      return undone ? linked(change.link) : cut(change.link);
  }
}

/** Tiles top to bottom, then left to right, so Tab follows the way the board reads. */
const readingOrder = (tiles: Tile[]) => [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);

/**
 * Draws clusters and tiles at their saved positions (canvas pixels) on the dot-grid
 * ground, through a camera that fits the scene on load and then pans and zooms
 * (see useCamera). The readout below shows where you are.
 */
export function Canvas({
  detail,
  laid,
  searchOpen = false,
  onSearchOpenChange = () => {},
}: {
  detail: InlayDetail;
  laid: LaidTiles;
  /** The omnibar is open (it can also open from the header pill). */
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
}) {
  // A body being dragged: its tile ids and how far it has come, in canvas pixels.
  const [moving, setMoving] = useState<{ ids: Set<string>; dx: number; dy: number } | null>(null);
  /** The tiles where they rest: seeded and laid, less deletions, with moves applied. */
  const placed = useMemo(
    () =>
      [...detail.tiles.filter((t) => !laid.removed.has(t.id)), ...laid.tiles].map((t) => {
        const at = laid.moved[t.id];
        const clusterId = laid.joined[t.id];
        return at || clusterId ? { ...t, ...at, ...(clusterId && { clusterId }) } : t;
      }),
    [detail.tiles, laid.joined, laid.moved, laid.removed, laid.tiles],
  );
  /** What the api stores, so search asks it about these and searches the rest here. */
  const storedTileIds = useMemo(() => new Set(detail.tiles.map((t) => t.id)), [detail.tiles]);
  const storedClusterIds = useMemo(
    () => new Set(detail.clusters.map((c) => c.id)),
    [detail.clusters],
  );
  /** The tiles as drawn: a dragged body follows the pointer. */
  const tiles = useMemo(
    () =>
      moving
        ? placed.map((t) =>
            moving.ids.has(t.id) ? { ...t, x: t.x + moving.dx, y: t.y + moving.dy } : t,
          )
        : placed,
    [placed, moving],
  );
  const clusters = useMemo(
    () => [...detail.clusters, ...laid.clusters],
    [detail.clusters, laid.clusters],
  );
  const laidIds = useMemo(() => new Set(laid.tiles.map((t) => t.id)), [laid.tiles]);
  const scene = useMemo(() => {
    const bounds = boundsOf(tiles, CLUSTER_PADDING);
    return { ...bounds, y: bounds.y - LABEL_OFFSET, h: bounds.h + LABEL_OFFSET };
  }, [tiles]);
  const floating = tiles.filter((t) => t.clusterId === null);
  const grades = useDeckGrades(tiles);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { camera, fit, flyTo, centreOn, viewport, cycleZoom, handlers, handleKey } = useCamera(
    viewportRef,
    scene,
  );
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [linking, setLinking] = useState<
    (FilamentDraft & { from: Tile; target: Tile | null; viaKeyboard: boolean }) | null
  >(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  // The dock's tool, and Pan held on for as long as Space is down.
  const [chosenTool, setTool] = useState<Tool>("select");
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const jobs = useJobStates();
  const markers = useMemo(() => {
    const m = new Map<string, "refining" | "failed">();
    for (const t of tiles) {
      const live = jobs.get(t.id);
      if (live === "queued" || live === "refining") m.set(t.id, "refining");
      else if (live === "failed") m.set(t.id, "failed");
      else if (!live && (t.status === "queued" || t.status === "refining")) m.set(t.id, "refining");
      else if (!live && t.status === "needs_you") m.set(t.id, "failed");
    }
    return m;
  }, [tiles, jobs]);
  const tool: Tool = spaceHeld ? "pan" : chosenTool;
  const linkDrag = useRef(false);
  // The selection (the Lasso, S, ⇧ click, ⌘A), and the loop being drawn, in window pixels.
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [loop, setLoop] = useState<{ x: number; y: number }[] | null>(null);
  const loopAdds = useRef(false);
  // The points as they arrive: moves can come faster than renders.
  const loopPoints = useRef<{ x: number; y: number }[]>([]);
  const empty = tiles.length === 0;
  useEffect(() => {
    if (empty) return;
    /** Keys typed into a field, or pressed on a control that Space activates, aren't tools. */
    const typing = (e: globalThis.KeyboardEvent) =>
      (e.target as Element).closest?.(
        "input, textarea, select, [contenteditable], dialog[open]",
      ) !== null;
    const onDown = (e: globalThis.KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      if (e.key === " " && !(e.target as Element).closest?.("button")) {
        e.preventDefault();
        setSpaceHeld(true);
      } else if (!e.repeat && (e.key === "v" || e.key === "V")) setTool("select");
      else if (!e.repeat && (e.key === "h" || e.key === "H")) setTool("pan");
      else if (!e.repeat && (e.key === "m" || e.key === "M")) setMapOpen((open) => !open);
    };
    const onUp = (e: globalThis.KeyboardEvent) => {
      if (e.key === " ") setSpaceHeld(false);
    };
    const onBlur = () => setSpaceHeld(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [empty]);
  // Comments (spec 10): the open thread's id (or DRAFT), and where a new one is pinned.
  const [openComment, setOpenComment] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null);
  const threads = useMemo(() => {
    const edited = new Map(laid.threads.map((t) => [t.id, t]));
    const seeded = detail.comments.map((t) => edited.get(t.id) ?? t);
    const started = laid.threads.filter((t) => !detail.comments.some((c) => c.id === t.id));
    return [...seeded, ...started].filter((t) => !laid.resolved.has(t.id));
  }, [detail.comments, laid.threads, laid.resolved]);
  const links = useMemo(() => {
    const ids = new Set(tiles.map((t) => t.id));
    return [...detail.links.filter((l) => !laid.unlinked.has(l.id)), ...laid.links].filter(
      (l) => ids.has(l.from) && ids.has(l.to),
    );
  }, [detail.links, laid.links, laid.unlinked, tiles]);
  const tier = camera ? tierOf(camera.zoom) : "Interactive";
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const [notice, setNotice] = useState<{ text: string; undo?: boolean } | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [extrusion, setExtrusion] = useState<Extrusion | null>(null);
  const hoveredTile = tiles.find((t) => t.id === hovered);
  const longPress = useRef<{ timer: number; x: number; y: number } | null>(null);

  /** Opens the radial menu at a window point, laying on the canvas point under it. */
  const openMenu = (x: number, y: number, viaKeyboard: boolean) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!camera || !box) return;
    const canvas = {
      x: Math.round((x - box.left - camera.tx) / camera.zoom),
      y: Math.round((y - box.top - camera.ty) / camera.zoom),
    };
    setMenu({ x, y, canvas, viaKeyboard });
  };

  /** Lays the ghost against one side of a tile and asks what it becomes. */
  const extrude = (parent: Tile, side: Side, viaKeyboard: boolean) => {
    if (!freeSides(parent, tiles).includes(side)) return false;
    setHovered(null);
    const ghost = ghostFor(parent, side);
    setExtrusion({
      side,
      phase: "choosing",
      ghost,
      clusterId: parent.clusterId,
      parentId: parent.id,
      viaKeyboard,
      at: toWindow(ghost),
    });
    return true;
  };

  /** Pulls a ghost out of a tile's edge to the pointer, snapping to ratios (spec 04). */
  const dragExtrude = (parent: Tile, side: Side, client: { x: number; y: number }) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!camera || !box) return;
    const px = (client.x - box.left - camera.tx) / camera.zoom;
    const py = (client.y - box.top - camera.ty) / camera.zoom;
    const pull = {
      east: px - (parent.x + parent.w),
      west: parent.x - px,
      south: py - (parent.y + parent.h),
      north: parent.y - py,
    }[side];
    const dragged = dragGhost(
      parent,
      side,
      pull,
      roomToward(parent, side, tiles),
      SNAP_PX / camera.zoom,
    );
    setExtrusion({
      side,
      phase: "dragging",
      ghost: dragged.ghost,
      label: ghostLabel(dragged),
      clusterId: parent.clusterId,
      parentId: parent.id,
      viaKeyboard: false,
      at: { x: 0, y: 0 },
    });
  };

  /** Release: a long enough ghost locks and asks for a kind; a short one goes away. */
  const endDrag = () => {
    if (!extrusion) return;
    const { ghost, side } = extrusion;
    const extent = side === "east" || side === "west" ? ghost.w : ghost.h;
    setExtrusion(
      extent < MIN_EXTENT
        ? null
        : { ...extrusion, phase: "choosing", label: undefined, at: toWindow(ghost) },
    );
  };

  const pickExtruded = async (kind: TileKind, title: string) => {
    if (!extrusion) return;
    const { ghost, clusterId, parentId, viaKeyboard } = extrusion;
    setExtrusion(null);
    // From a floating tile, the two become a new cluster (spec 04, the promo reel).
    const tile = await laid.lay(
      kind,
      { x: ghost.x + ghost.w / 2, y: ghost.y + ghost.h / 2 },
      { w: ghost.w, h: ghost.h, clusterId, title },
      clusterId ? undefined : parentId,
    );
    if (tile) setNotice({ text: "Joined: one cluster" });
    if (tile && viaKeyboard) requestAnimationFrame(() => focusTile(tile.id));
  };

  /** A rect on the canvas, in window coordinates. */
  const toWindow = (r: Rect) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!camera || !box) return { x: 0, y: 0 };
    return {
      x: box.left + camera.tx + (r.x + r.w / 2) * camera.zoom,
      y: box.top + camera.ty + (r.y + r.h / 2) * camera.zoom,
    };
  };

  const pick = async (kind: PetalPick) => {
    if (!menu) return;
    setMenu(null);
    if (kind === "comment") {
      // A pin at the point, with its card open for the first message.
      setDraft(menu.canvas);
      setOpenComment(DRAFT);
      return;
    }
    const tile = await laid.lay(kind, menu.canvas);
    // From the keyboard, carry on from the new tile.
    if (tile && menu.viaKeyboard) requestAnimationFrame(() => focusTile(tile.id));
  };

  // A notice such as "Laid: Story outline & script" shows for a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.undo ? 6000 : 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /** Lays a first-run preset in the middle of the view, then frames it. */
  const layStarter = async (starter: Starter) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!camera || !box) return;
    const at = {
      x: Math.round((box.width / 2 - camera.tx) / camera.zoom),
      y: Math.round((box.height / 2 - camera.ty) / camera.zoom),
    };
    const confirmed = await laid.layStarter(starter, at);
    if (!confirmed) return;
    setNotice({ text: `Laid: ${STARTER_NAMES[starter]}` });
    // Once the new scene has rendered: fit it, and carry on from its first tile.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        fit();
        const first = readingOrder(confirmed.tiles)[0];
        if (first) focusTile(first.id);
      }),
    );
  };

  const onContextMenu = (e: MouseEvent<HTMLElement>) => {
    if ((e.target as Element).closest(NO_MENU)) return;
    e.preventDefault();
    openMenu(e.clientX, e.clientY, false);
  };

  const cancelLongPress = () => {
    if (longPress.current) window.clearTimeout(longPress.current.timer);
    longPress.current = null;
  };
  /**
   * Moves a body (spec: "the cluster moves as one body") by dx, dy canvas pixels, or
   * springs it back if it would land on another. One step on the undo stack.
   */
  const moveBody = (members: Tile[], name: string, dx: number, dy: number) => {
    if (members.length === 0 || (Math.round(dx) === 0 && Math.round(dy) === 0)) return;
    if (blocked(members, dx, dy, placed)) {
      setNotice({ text: "No room there" });
      return;
    }
    laid.move(name, shifted(members, 0, 0), shifted(members, dx, dy));
    setNotice({ text: `Moved ${name}`, undo: true });
  };

  /** The selected tiles that can move or go (not ones still being laid). */
  const selectedTiles = placed.filter((t) => selection.has(t.id) && !isPending(t));
  const selectedName = selectionName(selectedTiles.map((t) => t.title));

  /** What moving the selection carries: each selected tile's body (a cluster moves whole). */
  const selectionBodies = () => {
    const all = new Map<string, Tile>();
    for (const t of selectedTiles) for (const m of bodyOf(t, placed)) all.set(m.id, m);
    return [...all.values()];
  };

  const select = (ids: Iterable<string>) => {
    const next = new Set(ids);
    setSelection(next);
    const titles = placed.filter((t) => next.has(t.id)).map((t) => t.title);
    setNotice({
      text:
        titles.length === 0
          ? "Nothing selected"
          : `${selectionName(titles)} selected: drag or ⇧ arrows move, ⌫ deletes, Esc clears`,
    });
  };

  const clearSelection = () => {
    if (selection.size === 0) return;
    setSelection(new Set());
    setNotice(null);
  };

  const toggleSelected = (id: string) => {
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    select(next);
  };

  /** Deletes the selection as one undo step. */
  const deleteSelection = () => {
    if (selectedTiles.length === 0) return;
    laid.removeAll(selectedTiles, selectedName);
    setSelection(new Set());
    setNotice({ text: `Deleted ${selectedName}`, undo: true });
    viewportRef.current?.focus({ preventScroll: true });
  };

  /** Ends a lasso: the tiles whose centres it loops are selected (added to, with ⇧). */
  const finishLoop = (points: { x: number; y: number }[]) => {
    const taken = lassoed(
      placed.filter((t) => !isPending(t)),
      points.map(toCanvas),
    ).map((t) => t.id);
    select(loopAdds.current ? [...selection, ...taken] : taken);
    loopPoints.current = [];
    setLoop(null);
    setTool("select");
  };

  /** The body a press starts to drag: a cluster by its label, a floating tile by its header. */
  const grabbed = (target: Element): { members: Tile[]; name: string } | null => {
    const body = grabbedBody(target);
    // Grabbing part of the selection carries the whole selection.
    if (body && body.members.some((t) => selection.has(t.id))) {
      const all = new Map([...body.members, ...selectionBodies()].map((t) => [t.id, t]));
      return { members: [...all.values()], name: selectedName };
    }
    return body;
  };

  const grabbedBody = (target: Element): { members: Tile[]; name: string } | null => {
    // Moving is layout, not a tile control, so it works at all zoom tiers.
    const clusterId = target.closest<HTMLElement>("[data-cluster-id]")?.dataset.clusterId;
    if (clusterId && target.closest(".cluster-label")) {
      const cluster = clusters.find((c) => c.id === clusterId);
      const members = placed.filter((t) => t.clusterId === clusterId);
      return cluster && members.length > 0 ? { members, name: cluster.name } : null;
    }
    if (!target.closest(".tile-head") || target.closest("button, input, a")) return null;
    const id = target.closest<HTMLElement>("[data-tile-id]")?.dataset.tileId;
    const tile = placed.find((t) => t.id === id);
    return tile && tile.clusterId === null && !isPending(tile)
      ? { members: [tile], name: tile.title }
      : null;
  };
  const drag = useRef<{
    members: Tile[];
    name: string;
    x: number;
    y: number;
    dx: number;
    dy: number;
    live: boolean;
  } | null>(null);

  /** The topmost tile at a window point (the Link tool's presses pass through tiles). */
  const tileUnder = (client: { x: number; y: number }, except?: string) => {
    const at = toCanvas(client);
    return (
      tiles.findLast(
        (t) =>
          t.id !== except && at.x >= t.x && at.x <= t.x + t.w && at.y >= t.y && at.y <= t.y + t.h,
      ) ?? null
    );
  };

  const pointerHandlers = {
    ...handlers,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (tool === "lasso" && e.button === 0) {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.focus({ preventScroll: true });
        loopAdds.current = e.shiftKey;
        loopPoints.current = [{ x: e.clientX, y: e.clientY }];
        setLoop(loopPoints.current);
        return;
      }
      if (tool === "select" && e.button === 0) {
        const target = e.target as Element;
        const tileId = target.closest<HTMLElement>("[data-tile-id]")?.dataset.tileId;
        if (e.shiftKey && tileId && !target.closest("button, input, textarea, a, label")) {
          // ⇧ click adds a tile to the selection, or takes it out.
          e.preventDefault();
          toggleSelected(tileId);
          return;
        }
        if (!tileId && !target.closest("button, input, textarea, a, .cluster-label, .comment-card"))
          clearSelection();
      }
      if (tool === "link" && e.button === 0) {
        const client = { x: e.clientX, y: e.clientY };
        const from = tileUnder(client);
        if (from) {
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          linkDrag.current = true;
          dragFilament(from, nearestPort(from, toCanvas(client)), client);
          return;
        }
      }
      const body = e.button === 0 && camera ? grabbed(e.target as Element) : null;
      if (body) {
        // No text selection while a body is dragged.
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drag.current = { ...body, x: e.clientX, y: e.clientY, dx: 0, dy: 0, live: false };
        return;
      }
      handlers.onPointerDown(e);
      cancelLongPress();
      if (e.pointerType !== "touch" || (e.target as Element).closest(NO_MENU)) return;
      const { clientX: x, clientY: y } = e;
      longPress.current = {
        x,
        y,
        timer: window.setTimeout(() => {
          longPress.current = null;
          openMenu(x, y, false);
        }, LONG_PRESS_MS),
      };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (loopPoints.current.length > 0) {
        const points = loopPoints.current;
        const last = points[points.length - 1]!;
        if (Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 4) {
          loopPoints.current = [...points, { x: e.clientX, y: e.clientY }];
          setLoop(loopPoints.current);
        }
        return;
      }
      if (linkDrag.current && linking) {
        dragFilament(linking.from, linking.port, { x: e.clientX, y: e.clientY });
        return;
      }
      const d = drag.current;
      if (d && camera) {
        if (!d.live && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return;
        d.live = true;
        d.dx = (e.clientX - d.x) / camera.zoom;
        d.dy = (e.clientY - d.y) / camera.zoom;
        setMoving({ ids: new Set(d.members.map((t) => t.id)), dx: d.dx, dy: d.dy });
        return;
      }
      handlers.onPointerMove(e);
      const p = longPress.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancelLongPress();
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (loopPoints.current.length > 0) {
        finishLoop([...loopPoints.current, { x: e.clientX, y: e.clientY }]);
        return;
      }
      if (linkDrag.current) {
        linkDrag.current = false;
        dropFilament({ x: e.clientX, y: e.clientY });
        return;
      }
      const d = drag.current;
      if (d) {
        drag.current = null;
        setMoving(null);
        if (d.live) moveBody(d.members, d.name, d.dx, d.dy);
        return;
      }
      handlers.onPointerUp(e);
      cancelLongPress();
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      loopPoints.current = [];
      setLoop(null);
      if (linkDrag.current) {
        linkDrag.current = false;
        setLinking(null);
      }
      drag.current = null;
      setMoving(null);
      handlers.onPointerCancel(e);
      cancelLongPress();
    },
  };

  // The tile a filament is aimed at wears the target ring.
  const targetId = linking?.target?.id ?? null;
  useEffect(() => {
    if (!targetId) return;
    const el = viewportRef.current?.querySelector<HTMLElement>(
      `[data-tile-id="${CSS.escape(targetId)}"]`,
    );
    el?.setAttribute("data-link-target", "true");
    return () => el?.removeAttribute("data-link-target");
  }, [targetId]);

  // Hovering a search result rings its tile in place (spec 06, "match previewed in place").
  useEffect(() => {
    if (!previewId) return;
    const el = viewportRef.current?.querySelector<HTMLElement>(
      `[data-tile-id="${CSS.escape(previewId)}"]`,
    );
    el?.setAttribute("data-previewed", "true");
    return () => el?.removeAttribute("data-previewed");
  }, [previewId]);

  /** Deletes a tile, offers Undo, and moves focus to a neighbour (or the canvas). */
  const deleteTile = (tile: Tile) => {
    const next = (["right", "down", "left", "up"] as Direction[])
      .map((d) => nextInDirection(tiles, tile, d))
      .find(Boolean);
    laid.remove(tile);
    setNotice({ text: `Deleted ${tile.title}`, undo: true });
    if (next) requestAnimationFrame(() => focusTile(next.id));
    else viewportRef.current?.focus({ preventScroll: true });
  };

  const titleOf = (id: string) =>
    [...detail.tiles, ...laid.tiles].find((t) => t.id === id)?.title ?? "a tile";

  /** Links two tiles, or cuts the filament between them if there is one. */
  const connect = (from: Tile, to: Tile) => {
    const existing = linkBetween(links, from.id, to.id);
    if (existing) {
      laid.unlink(existing);
      setNotice({ text: `Unlinked ${from.title} and ${to.title}`, undo: true });
    } else {
      setPulseId(laid.link(from.id, to.id).id);
      setNotice({ text: `Linked: ${from.title} → ${to.title}` });
    }
  };

  /** Canvas coordinates of a window point. */
  const toCanvas = (client: { x: number; y: number }) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!camera || !box) return client;
    return {
      x: (client.x - box.left - camera.tx) / camera.zoom,
      y: (client.y - box.top - camera.ty) / camera.zoom,
    };
  };

  /** The tile under a window point, other than the one a filament starts from. */
  const tileAt = (client: { x: number; y: number }, except: string) => {
    if (tool !== "link") return tileUnderPointer(client, except);
    return tileUnder(client, except);
  };
  const tileUnderPointer = (client: { x: number; y: number }, except: string) => {
    const id = document.elementFromPoint(client.x, client.y)?.closest<HTMLElement>("[data-tile-id]")
      ?.dataset.tileId;
    return id && id !== except ? (tiles.find((t) => t.id === id) ?? null) : null;
  };

  const dragFilament = (from: Tile, port: Port, client: { x: number; y: number }) =>
    setLinking({
      from,
      port,
      to: toCanvas(client),
      target: tileAt(client, from.id),
      viaKeyboard: false,
    });

  const dropFilament = (client: { x: number; y: number }) => {
    const target = linking && tileAt(client, linking.from.id);
    if (linking && target) connect(linking.from, target);
    setLinking(null);
  };

  /** L on a tile: a filament from it, aimed with the arrow keys (spec 12 input parity). */
  const startKeyboardLink = (from: Tile) => {
    const port = { side: "east" as const, x: from.x + from.w, y: from.y + from.h / 2 };
    setLinking({ from, port, to: { x: port.x + 64, y: port.y }, target: null, viaKeyboard: true });
    setNotice({
      text: `Linking from ${from.title}: arrow keys pick a tile, Enter links, Esc cancels`,
    });
  };

  /** Closes the open comment card; an unsent new comment goes with it. */
  const closeComment = () => {
    const id = openComment;
    setOpenComment(null);
    setDraft(null);
    if (id && id !== DRAFT)
      requestAnimationFrame(() =>
        viewportRef.current
          ?.querySelector<HTMLElement>(`[data-comment-id="${CSS.escape(id)}"]`)
          ?.focus({ preventScroll: true }),
      );
  };

  /** Sends a message: the first one starts the thread (an undo step), later ones reply. */
  const postComment = (text: string) => {
    const open = threads.find((t) => t.id === openComment);
    if (open) {
      laid.reply(open, ME, text);
      return;
    }
    if (!draft) return;
    const now = new Date();
    const id = `comment-${now.getTime().toString(36)}`;
    laid.comment({
      id,
      ...draft,
      messages: [{ id: `${id}-1`, author: ME, text, at: now.toISOString() }],
    });
    setDraft(null);
    setOpenComment(id);
  };

  const resolveComment = (thread: Comment) => {
    laid.resolve(thread);
    setOpenComment(null);
    setNotice({ text: "Resolved the comment", undo: true });
  };

  /** Undo and redo say what they did; a tile that comes back gets focus. */
  const undo = () => {
    const change = laid.undo();
    if (!change) return;
    setNotice({ text: describe(change, true, titleOf) });
    if (change.kind === "remove") requestAnimationFrame(() => focusTile(change.tile.id));
  };
  const redo = () => {
    const change = laid.redo();
    if (!change) return;
    setNotice({ text: describe(change, false, titleOf) });
  };

  /** Teleport (spec 06): fly to a tile and focus it, or frame a whole cluster. */
  const chooseResult = (choice: SearchChoice) => {
    onSearchOpenChange(false);
    setPreviewId(null);
    if ("tile" in choice) {
      // Focus once landed: focusing first would pan to it and cut the flight short.
      flyTo(choice.tile, () => focusTile(choice.tile.id));
    } else {
      flyToCluster(choice.cluster);
      viewportRef.current?.focus({ preventScroll: true });
    }
  };

  /** A cluster's bed with its label: what flying to it frames. */
  const clusterRect = (cluster: Cluster) => {
    const bed = boundsOf(
      tiles.filter((t) => t.clusterId === cluster.id),
      CLUSTER_PADDING,
    );
    return { ...bed, y: bed.y - LABEL_OFFSET, h: bed.h + LABEL_OFFSET };
  };

  /** Frames a whole cluster, its label included. */
  const flyToCluster = (cluster: Cluster) => flyTo(clusterRect(cluster));

  const focusTile = (id: string) =>
    viewportRef.current
      ?.querySelector<HTMLElement>(`[data-tile-id="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true });

  // Canvas focused: camera keys. Tile focused: arrows move between tiles, Enter goes
  // in, Esc goes out. Inside a tile: Esc returns to the tile; other keys are the control's.
  // Keys that work wherever focus is: ? for the shortcuts, and canvas keys
  // when nothing has focus yet (so arrows pan right after the page loads).
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      const typing = (e.target as Element | null)?.closest?.("input, textarea, select");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        // ⌘K or Ctrl+K toggles the omnibar, wherever focus is (spec 06).
        onSearchOpenChange(!searchOpen);
        e.preventDefault();
      } else if ((e.metaKey || e.ctrlKey) && !typing && e.key.toLowerCase() === "z") {
        // The spatial undo stack (spec 12): ⌘Z, and ⇧⌘Z to redo.
        if (e.shiftKey) redo();
        else undo();
        e.preventDefault();
      } else if (e.ctrlKey && !typing && e.key.toLowerCase() === "y") {
        redo();
        e.preventDefault();
      } else if (e.key === "/" && !e.shiftKey && !typing) {
        onSearchOpenChange(true);
        e.preventDefault();
      } else if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        setShortcutsOpen(true);
        e.preventDefault();
      } else if (document.activeElement === document.body && handleKey(e)) {
        viewportRef.current?.focus({ preventScroll: true });
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // Selection keys, on the canvas or a tile (not inside a tile's controls).
    const onTile = target.matches("[data-tile-id]");
    if ((target === e.currentTarget || onTile) && !linking?.viaKeyboard) {
      const mod = e.metaKey || e.ctrlKey;
      const arrow = ARROW_DIRECTIONS[e.key];
      if (mod && !e.altKey && e.key.toLowerCase() === "a") {
        select(placed.filter((t) => !isPending(t)).map((t) => t.id));
        e.preventDefault();
        return;
      }
      if (onTile && !mod && !e.altKey && e.key.toLowerCase() === "s") {
        toggleSelected(target.dataset.tileId!);
        e.preventDefault();
        return;
      }
      if (selectedTiles.length > 0) {
        if (e.shiftKey && arrow && !mod && !e.altKey) {
          const step = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[arrow];
          moveBody(selectionBodies(), selectedName, step[0]! * MOVE_STEP, step[1]! * MOVE_STEP);
          e.preventDefault();
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          deleteSelection();
          e.preventDefault();
          return;
        }
        if (e.key === "Escape") {
          clearSelection();
          e.preventDefault();
          return;
        }
      }
    }
    if (target === e.currentTarget) {
      if (e.key === "Enter" && e.shiftKey) {
        const box = e.currentTarget.getBoundingClientRect();
        openMenu(box.left + box.width / 2, box.top + box.height / 2, true);
        e.preventDefault();
      } else if (handleKey(e)) {
        e.preventDefault();
      }
      return;
    }
    const tileEl = target.closest<HTMLElement>("[data-tile-id]");
    if (!tileEl) return;
    if (target !== tileEl) {
      if (e.key === "Escape") {
        tileEl.focus({ preventScroll: true });
        e.preventDefault();
      }
      return;
    }
    const direction = ARROW_DIRECTIONS[e.key];
    const from = tiles.find((t) => t.id === tileEl.dataset.tileId);
    if (linking?.viaKeyboard) {
      // Aiming a filament: arrows move the target, Enter links, Esc (or Tab) lets go.
      if (direction) {
        const others = tiles.filter((t) => t.id !== linking.from.id);
        const next = nextInDirection(others, linking.target ?? linking.from, direction);
        if (next) setLinking({ ...linking, target: next });
      } else if (e.key === "Enter") {
        if (linking.target) connect(linking.from, linking.target);
        setLinking(null);
      } else if (e.key === "Escape" || e.key === "Tab") {
        setLinking(null);
        setNotice(null);
        if (e.key === "Tab") return;
      } else {
        return;
      }
      e.preventDefault();
      return;
    }
    if (e.shiftKey && direction && from) {
      // ⇧ + arrow moves the tile's body one grid step: its cluster, or itself when floating.
      if (!isPending(from)) {
        const resting = placed.find((t) => t.id === from.id) ?? from;
        const members = bodyOf(resting, placed);
        const name = clusters.find((c) => c.id === from.clusterId)?.name ?? from.title;
        const step = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction];
        moveBody(members, name, step[0]! * MOVE_STEP, step[1]! * MOVE_STEP);
      }
      e.preventDefault();
      return;
    }
    if (e.altKey) {
      // ⌥ + arrow extrudes that way (spec 12). A blocked side does nothing.
      const side = ARROW_SIDES[e.key];
      if (!side || !from) return;
      if (tier === "Interactive") extrude(from, side, true);
    } else if (direction && from) {
      const next = nextInDirection(tiles, from, direction);
      if (next) focusTile(next.id);
    } else if (e.key.toLowerCase() === "l" && !e.metaKey && !e.ctrlKey && from) {
      if (tier === "Interactive") startKeyboardLink(from);
    } else if ((e.key === "Delete" || e.key === "Backspace") && from) {
      if (tier === "Interactive") deleteTile(from);
    } else if (e.key === "Enter") {
      const first = [...tileEl.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
        (el) => !el.closest("[inert]"),
      );
      first?.focus();
    } else if (e.key === "Escape") {
      viewportRef.current?.focus({ preventScroll: true });
    } else {
      return;
    }
    e.preventDefault();
  };

  return (
    <ClusterGradeContext value={grades}>
      <CanvasTierContext value={tier}>
        <LaidTileIdsContext value={laidIds}>
          <SelectedTileIdsContext value={selection}>
            <AutostartContext value={laid.takeAutostart}>
              <div
                ref={viewportRef}
                className="canvas-viewport"
                data-testid="canvas-ground"
                data-tier={tier}
                data-tool={tool}
                data-searching={searchOpen && !previewId ? "true" : undefined}
                role="region"
                aria-label="Canvas. Drag or use the arrow keys to pan, plus and minus to zoom."
                tabIndex={0}
                onKeyDown={onKeyDown}
                style={
                  camera
                    ? {
                        backgroundPosition: `${camera.tx}px ${camera.ty}px`,
                        backgroundSize: `${GRID * camera.zoom}px ${GRID * camera.zoom}px`,
                      }
                    : undefined
                }
                onContextMenu={onContextMenu}
                onPointerOver={(e) => {
                  const el = (e.target as Element).closest<HTMLElement>(
                    "[data-tile-id], [data-bead-for], [data-port-for]",
                  );
                  setHovered(
                    el
                      ? (el.dataset.tileId ?? el.dataset.beadFor ?? el.dataset.portFor ?? null)
                      : null,
                  );
                }}
                onPointerLeave={() => setHovered(null)}
                {...pointerHandlers}
              >
                <div
                  className="canvas"
                  style={
                    camera
                      ? ({
                          transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.zoom})`,
                          "--zoom": camera.zoom,
                        } as CSSProperties)
                      : { visibility: "hidden" }
                  }
                >
                  {clusters.map((cluster) => {
                    const members = readingOrder(tiles.filter((t) => t.clusterId === cluster.id));
                    if (members.length === 0) return null;
                    const bed = boundsOf(members, CLUSTER_PADDING);
                    return (
                      <div key={cluster.id} data-cluster-id={cluster.id}>
                        <div
                          className="cluster-label"
                          data-testid="cluster-label"
                          title="Drag to move the cluster"
                          style={{ left: bed.x, top: bed.y - LABEL_OFFSET }}
                        >
                          <Grip />
                          <span className="cluster-name">{cluster.name}</span>
                          <span className="tag tag-ink">{members.length} tiles</span>
                        </div>
                        <section
                          role="group"
                          aria-label={cluster.name}
                          className="cluster"
                          style={position(bed)}
                        >
                          {members.map((tile) => (
                            <PlacedTile key={tile.id} tile={tile} origin={bed} />
                          ))}
                        </section>
                      </div>
                    );
                  })}
                  {readingOrder(floating).map((tile) => (
                    <PlacedTile key={tile.id} tile={tile} origin={{ x: 0, y: 0, w: 0, h: 0 }} />
                  ))}
                  <FilamentLayer links={links} tiles={tiles} draft={linking} pulseId={pulseId} />
                  {tiles
                    .filter((t) => selection.has(t.id))
                    .map((t) => (
                      <span
                        key={`corners-${t.id}`}
                        className="selection-corners"
                        data-testid="selection-corners"
                        style={{ left: t.x, top: t.y, width: t.w, height: t.h }}
                      />
                    ))}
                  {threads.map((t) => (
                    <CommentPin
                      key={t.id}
                      at={t}
                      commentId={t.id}
                      label={`Comment by ${t.messages[0]!.author}: ${t.messages[0]!.text.slice(0, 60)}`}
                      open={openComment === t.id}
                      onToggle={() =>
                        openComment === t.id ? closeComment() : setOpenComment(t.id)
                      }
                    />
                  ))}
                  {draft && (
                    <CommentPin
                      at={draft}
                      commentId={DRAFT}
                      label="New comment"
                      open
                      onToggle={closeComment}
                    />
                  )}
                  {(() => {
                    const open = threads.find((t) => t.id === openComment);
                    if (open)
                      return (
                        <CommentCard
                          key={open.id}
                          at={open}
                          thread={open}
                          commentId={open.id}
                          onPost={postComment}
                          onResolve={() => resolveComment(open)}
                          onClose={closeComment}
                        />
                      );
                    if (openComment === DRAFT && draft)
                      return (
                        <CommentCard
                          key={DRAFT}
                          at={draft}
                          thread={null}
                          commentId={DRAFT}
                          onPost={postComment}
                          onResolve={() => {}}
                          onClose={closeComment}
                        />
                      );
                    return null;
                  })()}
                  {(linking?.from ?? hoveredTile) &&
                    tier === "Interactive" &&
                    !linking?.viaKeyboard && (
                      <DockingPorts
                        tile={linking?.from ?? hoveredTile!}
                        onDrag={(port, at) => dragFilament(linking?.from ?? hoveredTile!, port, at)}
                        onDrop={dropFilament}
                      />
                    )}
                  {hoveredTile &&
                    !linking &&
                    extrusion?.phase !== "choosing" &&
                    tier === "Interactive" && (
                      <ExtrudeBeads
                        tile={hoveredTile}
                        sides={freeSides(hoveredTile, tiles)}
                        onExtrude={(side) => extrude(hoveredTile, side, false)}
                        onDrag={(side, at) => dragExtrude(hoveredTile, side, at)}
                        onDragEnd={endDrag}
                      />
                    )}
                  {extrusion && (
                    <ExtrudeGhost
                      rect={extrusion.ghost}
                      label={extrusion.label}
                      locked={extrusion.phase === "choosing"}
                    />
                  )}
                </div>
              </div>
              {camera && (
                <CameraReadout
                  camera={camera}
                  viewport={viewportRef}
                  onCycleZoom={cycleZoom}
                  onReset={fit}
                  onShowShortcuts={() => setShortcutsOpen(true)}
                  onResetScene={laid.edited ? laid.reset : undefined}
                  resetSceneLabel={
                    detail.tiles.length === 0 ? "Back to the empty void" : "Reset scene"
                  }
                />
              )}
              {loop && (
                <svg className="lasso" aria-hidden>
                  <path data-testid="lasso-path" d={loopPath(loop)} />
                </svg>
              )}
              <Dock
                tool={tool}
                onTool={setTool}
                mapOpen={mapOpen}
                onMap={() => setMapOpen((open) => !open)}
                empty={empty}
              />
              {camera && !empty && (
                <OffscreenMarkers
                  clusters={clusters
                    .map((cluster) => ({
                      cluster,
                      tiles: tiles.filter((t) => t.clusterId === cluster.id).length,
                    }))
                    .filter((c) => c.tiles > 0)
                    .map((c) => ({ ...c, rect: clusterRect(c.cluster) }))}
                  view={viewOf(camera, viewport)}
                  viewport={viewport}
                  onFly={flyToCluster}
                />
              )}
              {mapOpen && !empty && camera && (
                <Radar
                  tiles={tiles}
                  clusters={clusters}
                  scene={scene}
                  view={viewOf(camera, viewport)}
                  markers={markers}
                  onCentre={centreOn}
                  onCluster={flyToCluster}
                />
              )}
              {tiles.length === 0 && <FirstRun onPick={layStarter} />}
              {notice && (
                <div role="status" className="toast">
                  <span className="mono-label">{notice.text}</span>
                  {notice.undo && (
                    <button type="button" className="readout-button mono-label" onClick={undo}>
                      Undo <kbd className="kbd">⌘Z</kbd>
                    </button>
                  )}
                </div>
              )}
              {extrusion?.phase === "choosing" && (
                <ExtrudePicker
                  at={extrusion.at}
                  onPick={pickExtruded}
                  onClose={() => setExtrusion(null)}
                />
              )}
              {searchOpen && (
                <Omnibar
                  inlayId={detail.inlay.id}
                  storedTileIds={storedTileIds}
                  storedClusterIds={storedClusterIds}
                  tiles={tiles}
                  clusters={clusters}
                  onChoose={chooseResult}
                  onPreview={setPreviewId}
                  onClose={() => onSearchOpenChange(false)}
                />
              )}
              {menu && <RadialMenu at={menu} onPick={pick} onClose={() => setMenu(null)} />}
              {laid.error && (
                <div role="alert" className="toast">
                  <span className="tag tag-signal">Needs you</span>
                  <span className="body">{laid.error}</span>
                  <button
                    type="button"
                    className="readout-button mono-label"
                    onClick={laid.dismissError}
                  >
                    Dismiss
                  </button>
                </div>
              )}
              <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
            </AutostartContext>
          </SelectedTileIdsContext>
        </LaidTileIdsContext>
      </CanvasTierContext>
    </ClusterGradeContext>
  );
}

/**
 * Live deck settings per cluster, starting from each cluster's deck tile.
 * Local to the session: moving a slider re-grades the plates but isn't saved yet.
 */
function useDeckGrades(tiles: Tile[]): ClusterGrades {
  const [overrides, setOverrides] = useState<Record<string, Partial<DeckSettings>>>({});
  return useMemo(() => {
    const decks = new Map<string, DeckSettings>();
    for (const t of tiles) if (t.kind === "deck" && t.clusterId) decks.set(t.clusterId, t.content);
    return {
      get: (clusterId) => {
        const base = decks.get(clusterId);
        return base && { ...base, ...overrides[clusterId] };
      },
      update: (clusterId, patch) =>
        setOverrides((all) => ({ ...all, [clusterId]: { ...all[clusterId], ...patch } })),
    };
  }, [tiles, overrides]);
}

function PlacedTile({ tile, origin }: { tile: Tile; origin: Rect }) {
  return <TileCard tile={tile} style={position(relativeTo(tile, origin))} />;
}

/** The six-dot drag grip on a cluster label. */
function Grip() {
  return (
    <span className="grip" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}
