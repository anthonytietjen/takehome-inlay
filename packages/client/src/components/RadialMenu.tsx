import type { TileKind } from "@inlay/shared";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

/** The wheel's size and the petals' distance from its centre (spec 03 reference). */
const WHEEL = 260;
const PETAL_RADIUS = 94;
/** Keep the whole wheel this far inside the window. */
const EDGE = 8;

type Petal = { label: string; kind: TileKind | null; icon: ReactNode };

/** Clockwise from the top, as in the reference: four tile kinds, then Comment and Frame. */
const PETALS: Petal[] = [
  {
    label: "Image tile",
    kind: "image",
    icon: (
      <>
        <rect x="1.8" y="3" width="12.4" height="10" rx="2.4" />
        <path d="M2.4 10.6L5.6 7.8L8.4 10.2L10.6 8.4L13.6 11" strokeLinejoin="round" />
        <circle cx="10.4" cy="6" r="1.1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  {
    label: "Thought tile",
    kind: "thought",
    icon: <path d="M2.6 4.2h10.8M2.6 8h7.6M2.6 11.8h5.2" />,
  },
  {
    label: "Mood tile",
    kind: "mood",
    icon: (
      <>
        <rect x="2" y="2" width="5.2" height="5.2" rx="1.4" />
        <rect x="8.8" y="2" width="5.2" height="5.2" rx="1.4" />
        <rect x="2" y="8.8" width="5.2" height="5.2" rx="1.4" />
        <rect x="8.8" y="8.8" width="5.2" height="5.2" rx="1.4" />
      </>
    ),
  },
  {
    label: "Deck tile",
    kind: "deck",
    icon: (
      <>
        <circle cx="5" cy="5.4" r="2.6" />
        <circle cx="11" cy="10.6" r="2.6" />
        <path d="M5 8v5.2M11 2.8V8" />
      </>
    ),
  },
  {
    label: "Comment",
    kind: null,
    icon: (
      <path
        d="M2.4 4.4a2 2 0 012-2h7.2a2 2 0 012 2v4.8a2 2 0 01-2 2H7.2L4 14v-2.8h-1.6z"
        strokeLinejoin="round"
      />
    ),
  },
  {
    label: "Frame",
    kind: null,
    icon: <path d="M4.4 1.6v12.8M11.6 1.6v12.8M1.6 4.4h12.8M1.6 11.6h12.8" />,
  },
];

/**
 * The radial menu (spec 03): six petals around the point it opened at. The four tile
 * kinds lay a tile there; Comment and Frame aren't in this build. Arrow keys move
 * between petals, Enter picks, Esc or a click outside closes.
 */
export function RadialMenu({
  at,
  onPick,
  onClose,
}: {
  /** Where it opened, in window coordinates. */
  at: { x: number; y: number };
  onPick: (kind: TileKind) => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus();
    // Closing drops focus to the page: give it back to where it was.
    return () => {
      if (!document.activeElement || document.activeElement === document.body)
        opener?.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? []),
    ];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step) {
      items[(index + step + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      items[0]?.focus();
    } else if (e.key === "End") {
      items.at(-1)?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      onClose();
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const half = WHEEL / 2;
  const left = Math.min(Math.max(at.x, half + EDGE), window.innerWidth - half - EDGE);
  const top = Math.min(Math.max(at.y, half + EDGE), window.innerHeight - half - EDGE);

  return (
    <div
      className="radial-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        className="radial"
        role="menu"
        aria-label="Lay a tile"
        style={{ left: left - half, top: top - half, width: WHEEL, height: WHEEL }}
        onKeyDown={onKeyDown}
      >
        <span className="radial-disc" aria-hidden />
        <span className="radial-hub mono-label" aria-hidden>
          Lay
          <br />
          here
        </span>
        {PETALS.map(({ label, kind, icon }, i) => {
          const angle = ((i * 60 - 90) * Math.PI) / 180;
          return (
            <button
              key={label}
              type="button"
              role="menuitem"
              className="radial-petal"
              disabled={kind === null}
              title={kind === null ? "Not in this build" : undefined}
              style={{
                left: half + PETAL_RADIUS * Math.cos(angle),
                top: half + PETAL_RADIUS * Math.sin(angle),
              }}
              onClick={() => kind && onPick(kind)}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                aria-hidden
              >
                {icon}
              </svg>
              <span className="mono-label">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
