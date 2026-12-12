import type { ReactNode } from "react";

/** What a drag on the canvas does. */
export type Tool = "select" | "pan" | "link";

type DockItem = {
  label: string;
  tool: Tool | null;
  keys?: string;
  icon: ReactNode;
};

/** The dock's tools, with the design's icons (spec 03). Lasso isn't built yet. */
const ITEMS: DockItem[] = [
  {
    label: "Select",
    tool: "select",
    keys: "V",
    icon: <path d="M3 2.2L12.4 8.2L8.2 9.1L6.6 13.2Z" className="dock-fill" strokeWidth="1.1" />,
  },
  {
    label: "Pan",
    tool: "pan",
    keys: "H, or hold Space",
    icon: (
      <path d="M5 7.5V4.2a1 1 0 012 0v3.3m0 0V3.2a1 1 0 012 0v4.3m0 0V4.4a1 1 0 012 0v4.9c0 2.6-1.4 4.4-3.8 4.4-1.6 0-2.6-.7-3.4-2L3 9.4a1 1 0 011.6-1.2L5 8.8" />
    ),
  },
  {
    label: "Lasso",
    tool: null,
    icon: (
      <>
        <path
          d="M13.5 7.2c0 2.9-2.5 5-5.5 5-1.4 0-2.4.5-2.4 1.3 0 .6.5 1 1.2 1"
          strokeDasharray="2.6 2.2"
        />
        <path d="M2.5 7.2c0-2.9 2.5-5 5.5-5s5.5 2.1 5.5 5" strokeDasharray="2.6 2.2" />
      </>
    ),
  },
  {
    label: "Link",
    tool: "link",
    icon: (
      <path d="M6.6 9.4L9.4 6.6M6.2 4.6l1.2-1.2a2.8 2.8 0 014 4L10.2 8.6M5.8 7.4L4.6 8.6a2.8 2.8 0 004 4l1.2-1.2" />
    ),
  },
];

const MAP_ICON = (
  <>
    <path d="M1.8 4.2L5.8 2.4L10.2 4.2L14.2 2.4V11.8L10.2 13.6L5.8 11.8L1.8 13.6V4.2Z" />
    <path d="M5.8 2.4V11.8M10.2 4.2V13.6" />
  </>
);

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/**
 * The dock (spec 03): the canvas tools at the bottom centre, Select, Pan, Lasso and Link,
 * then Map past a divider. The tools dim until there is something to select.
 */
export function Dock({
  tool,
  onTool,
  mapOpen,
  onMap,
  empty,
}: {
  tool: Tool;
  onTool: (tool: Tool) => void;
  /** Whether Altitude, the map, is showing (Map is a toggle, not a tool). */
  mapOpen: boolean;
  onMap: () => void;
  /** No tiles yet: all tools dim. */
  empty: boolean;
}) {
  const item = ({ label, tool: t, keys, icon }: DockItem) => (
    <button
      key={label}
      type="button"
      className="dock-tool"
      aria-pressed={t !== null && !empty ? tool === t : undefined}
      disabled={empty || t === null}
      title={t === null ? "Not in this build" : keys ? `${label} (${keys})` : label}
      onClick={() => t && onTool(t)}
    >
      <Icon>{icon}</Icon>
      <span className="dock-label">{label}</span>
    </button>
  );
  return (
    <div role="toolbar" aria-label="Tools" className="dock">
      {ITEMS.map(item)}
      <span className="dock-divider" aria-hidden />
      <button
        type="button"
        className="dock-tool"
        aria-pressed={empty ? undefined : mapOpen}
        disabled={empty}
        title="Map (M)"
        onClick={onMap}
      >
        <Icon>{MAP_ICON}</Icon>
        <span className="dock-label">Map</span>
      </button>
    </div>
  );
}
