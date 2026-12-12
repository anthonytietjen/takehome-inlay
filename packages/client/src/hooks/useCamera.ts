import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  fitCamera,
  nextPreset,
  panBy,
  zoomAt,
  type Camera,
  type Insets,
  type Size,
} from "../utils/camera";
import type { Rect } from "../utils/layout";

/** Room kept clear for the chrome above and the readout below when fitting. */
export const FIT_INSETS: Insets = { top: 80, right: 24, bottom: 72, left: 24 };
/** Arrow keys pan this far (Shift: four times as far). */
const KEY_PAN = 60;
/** Camera flights (spec 06: 420ms ease-out). */
const FLIGHT_MS = 420;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** A press has to move this far before it becomes a pan, so clicks and taps still work. */
const DRAG_THRESHOLD = 3;
/** Mouse presses on these don't pan: they're controls, or tile content. */
const MOUSE_NO_PAN = "button, input, textarea, label, a, .tile, .cluster-label, .comment-card";
/** Touch presses on these don't pan (sliders and buttons). Elsewhere, even on a tile, they do. */
const TOUCH_NO_PAN = "button, input, textarea, label, a, .comment-card";

/** The parts of a key event the camera reads (React's and the DOM's both fit). */
export type CameraKey = Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "metaKey" | "ctrlKey">;

type Pointer = { x: number; y: number; startX: number; startY: number; panning: boolean };

/**
 * The canvas camera: fits the scene on load (and on resize, until the user moves),
 * pans by drag, touch, trackpad scroll and arrow keys, and zooms by pinch,
 * Ctrl or ⌘ + scroll, + and -, and the zoom presets.
 */
export function useCamera(viewportRef: RefObject<HTMLElement | null>, scene: Rect) {
  const [camera, setCamera] = useState<Camera | null>(null);
  const moved = useRef(false);
  const pointers = useRef(new Map<number, Pointer>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  const viewportSize = useCallback(() => {
    const el = viewportRef.current;
    return { width: el?.clientWidth ?? 0, height: el?.clientHeight ?? 0 };
  }, [viewportRef]);

  // The latest scene, for Reset view. Laying a tile changes the scene, but the camera
  // holds still: it only fits on load, on resize (until the user moves) and on request.
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  const fit = useCallback(() => {
    moved.current = false;
    setCamera(fitCamera(sceneRef.current, viewportSize(), FIT_INSETS));
  }, [viewportSize]);

  // The camera as last rendered, for flights to start from.
  const cameraRef = useRef(camera);
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);
  const flight = useRef<number | null>(null);
  const land = () => {
    if (flight.current !== null) cancelAnimationFrame(flight.current);
    flight.current = null;
  };

  const move = useCallback((update: (c: Camera) => Camera) => {
    // Any move by the user takes over from a flight in progress.
    if (flight.current !== null) cancelAnimationFrame(flight.current);
    flight.current = null;
    moved.current = true;
    setCamera((c) => (c ? update(c) : c));
  }, []);

  /**
   * Flies the camera to `to` in one continuous 420ms ease-out move (spec 06), then calls
   * `onLand`. With reduced motion it lands at once.
   */
  const flyToCamera = useCallback((to: Camera, onLand?: () => void) => {
    const from = cameraRef.current;
    moved.current = true;
    land();
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!from || still) {
      setCamera(to);
      onLand?.();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = easeOut(Math.min(1, (now - start) / FLIGHT_MS));
      setCamera({
        zoom: from.zoom + (to.zoom - from.zoom) * t,
        tx: from.tx + (to.tx - from.tx) * t,
        ty: from.ty + (to.ty - from.ty) * t,
      });
      flight.current = t < 1 ? requestAnimationFrame(step) : null;
      if (t >= 1) onLand?.();
    };
    flight.current = requestAnimationFrame(step);
  }, []);

  /** Flies the camera to frame a rect (at most 100%). */
  const flyTo = useCallback(
    (rect: Rect, onLand?: () => void) =>
      flyToCamera(fitCamera(rect, viewportSize(), FIT_INSETS), onLand),
    [flyToCamera, viewportSize],
  );

  /**
   * Centres the view on a canvas point at the current zoom: a flight, or at once while
   * the radar's view box is dragged.
   */
  const centreOn = useCallback(
    (point: { x: number; y: number }, instant = false) => {
      const from = cameraRef.current;
      if (!from) return;
      const { width, height } = viewportSize();
      const to = {
        zoom: from.zoom,
        tx: width / 2 - point.x * from.zoom,
        ty: height / 2 - point.y * from.zoom,
      };
      if (instant) {
        moved.current = true;
        land();
        setCamera(to);
      } else flyToCamera(to);
    },
    [flyToCamera, viewportSize],
  );
  useEffect(() => land, []);

  const zoomTo = useCallback(
    (zoom: number | ((current: number) => number)) => {
      const { width, height } = viewportSize();
      move((c) =>
        zoomAt(c, typeof zoom === "function" ? zoom(c.zoom) : zoom, {
          x: width / 2,
          y: height / 2,
        }),
      );
    },
    [move, viewportSize],
  );

  // Fit before the first paint (it needs the viewport's measured size), and again
  // on resize until the user moves the camera.
  // The viewport's size is kept as state too, for views that draw the camera (the radar).
  // The observer reports it once on starting, then on each resize.
  const [viewport, setViewport] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    fit();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setViewport(viewportSize());
      if (!moved.current) fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit, viewportRef, viewportSize]);

  // Wheel: scroll pans, Ctrl or ⌘ + scroll (and trackpad pinch) zooms at the cursor.
  // Added by hand because React's wheel listener is passive and can't preventDefault.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const box = el.getBoundingClientRect();
        const at = { x: e.clientX - box.left, y: e.clientY - box.top };
        move((c) => zoomAt(c, c.zoom * Math.exp(-e.deltaY * 0.01), at));
      } else {
        move((c) => panBy(c, -e.deltaX, -e.deltaY));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [move, viewportRef]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const target = e.target as Element;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (target.closest(e.pointerType === "touch" ? TOUCH_NO_PAN : MOUSE_NO_PAN)) return;
    if (e.pointerType === "mouse") {
      // A press on the ground may become a pan, so it must not start a text selection
      // that sweeps across the tiles. Cancelling that also skips the browser's focus
      // move and selection clear, so do both here.
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      e.currentTarget.focus({ preventScroll: true });
    }
    pointers.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      panning: false,
    });
    if (pointers.current.size === 2) pinch.current = null;
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.panning) {
      if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < DRAG_THRESHOLD) return;
      p.panning = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      // Pan the part of the drag that came before the threshold, too.
      move((c) => panBy(c, e.clientX - p.startX, e.clientY - p.startY));
      p.x = e.clientX;
      p.y = e.clientY;
      return;
    }
    p.x = e.clientX;
    p.y = e.clientY;

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const box = e.currentTarget.getBoundingClientRect();
      const mid = { x: (a.x + b.x) / 2 - box.left, y: (a.y + b.y) / 2 - box.top };
      setCamera((c) => {
        if (!c) return c;
        pinch.current ??= { distance, zoom: c.zoom };
        const next = panBy(c, dx / 2, dy / 2);
        return zoomAt(next, (pinch.current.zoom * distance) / pinch.current.distance, mid);
      });
      moved.current = true;
    } else {
      move((c) => panBy(c, dx, dy));
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  };

  /**
   * Canvas keys: arrows pan (Shift: further), + and - zoom, ⇧1 fits, ⌘0 is 100%.
   * Returns whether the key was used. The caller decides when the canvas owns the keys.
   */
  const handleKey = (e: CameraKey): boolean => {
    const step = e.shiftKey ? KEY_PAN * 4 : KEY_PAN;
    const pans: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (pans[e.key]) {
      move((c) => panBy(c, ...pans[e.key]));
    } else if (e.key === "+" || e.key === "=") {
      zoomTo((z) => z * 1.25);
    } else if (e.key === "-" || e.key === "_") {
      zoomTo((z) => z * 0.8);
    } else if (e.key === "!" || (e.shiftKey && e.code === "Digit1")) {
      fit();
    } else if (e.key === "0" && (e.metaKey || e.ctrlKey)) {
      zoomTo(1);
    } else {
      return false;
    }
    return true;
  };

  /** Pans just enough to bring an element inside the area clear of the chrome. */
  const reveal = useCallback(
    (el: Element) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const v = viewport.getBoundingClientRect();
      const area = {
        left: v.left + FIT_INSETS.left,
        right: v.right - FIT_INSETS.right,
        top: v.top + FIT_INSETS.top,
        bottom: v.bottom - FIT_INSETS.bottom,
      };
      // Show the whole tile when it fits, otherwise the focused control itself.
      const tile = el.closest(".tile");
      const tileBox = tile?.getBoundingClientRect();
      const box =
        tileBox &&
        tileBox.width <= area.right - area.left &&
        tileBox.height <= area.bottom - area.top
          ? tileBox
          : el.getBoundingClientRect();
      const shift = (start: number, end: number, min: number, max: number) =>
        start < min || end - start > max - min ? min - start : end > max ? max - end : 0;
      const dx = shift(box.left, box.right, area.left, area.right);
      const dy = shift(box.top, box.bottom, area.top, area.bottom);
      if (dx || dy) move((c) => panBy(c, dx, dy));
    },
    [move, viewportRef],
  );

  // Keyboard focus moves the camera, not the page. The browser scrolls the viewport
  // to show a focused element even with overflow hidden: undo that, then pan instead.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onScroll = () => {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    };
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as Element;
      if (target === el || !target.matches(":focus-visible")) return;
      requestAnimationFrame(() => reveal(target));
    };
    el.addEventListener("scroll", onScroll);
    el.addEventListener("focusin", onFocusIn);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", onFocusIn);
    };
  }, [reveal, viewportRef]);

  return {
    camera,
    fit,
    flyTo,
    centreOn,
    viewport,
    cycleZoom: () => zoomTo(nextPreset),
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    handleKey,
  };
}
