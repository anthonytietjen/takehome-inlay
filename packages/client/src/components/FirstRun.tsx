import { STARTER_NAMES, type Starter } from "@inlay/shared";

const STARTERS = Object.keys(STARTER_NAMES) as Starter[];

/**
 * First run (spec 07): the empty canvas with Display type in the centre and the three
 * presets. The panel lets right-clicks through to the canvas around it.
 */
export function FirstRun({ onPick }: { onPick: (starter: Starter) => void }) {
  return (
    <div className="first-run">
      <div className="empty">
        <SeedRing />
        <h2 className="display">Lay your first inlay</h2>
        <p className="caption muted">
          Right-click anywhere on the canvas (⇧↵ from the keyboard), press{" "}
          <kbd className="kbd">⌘K</kbd> to search, or start from a preset.
        </p>
        <div className="presets">
          {STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              className="preset-button"
              onClick={() => onPick(starter)}
            >
              <span aria-hidden>+</span> {STARTER_NAMES[starter]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The seed ring above the heading: two hairline rings and a slow arc around a core. */
function SeedRing() {
  return (
    <div className="seed-ring" aria-hidden>
      <span className="seed-ring-outer" />
      <span className="seed-ring-inner" />
      <svg width="206" height="206" viewBox="0 0 206 206">
        <defs>
          <linearGradient id="seed-arc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--ink)" stopOpacity=".9" />
            <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle
          cx="103"
          cy="103"
          r="102.5"
          fill="none"
          stroke="url(#seed-arc)"
          strokeWidth="1.4"
          strokeDasharray="150 500"
          strokeLinecap="round"
        />
      </svg>
      <span className="seed-ring-core" />
    </div>
  );
}
