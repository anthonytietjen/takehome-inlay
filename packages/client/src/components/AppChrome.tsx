import { useActiveJobCount } from "../hooks/useActiveJobCount";
import { useSyncState, type SyncState } from "../hooks/useSync";

/**
 * Floating chrome over the canvas (spec 03): wordmark, inlay name, sync and refining state.
 * While loading it shows a placeholder bar; without an inlay (on errors), just the wordmark.
 */
export function AppChrome({
  inlayName,
  loading,
  onSearch,
}: {
  inlayName?: string;
  loading?: boolean;
  /** Opens the omnibar (spec 12: the header pill). Shown once the inlay has loaded. */
  onSearch?: () => void;
}) {
  const refining = useActiveJobCount();

  return (
    <header className="chrome">
      <div className="chrome-panel">
        <Logo />
        <span className="chrome-wordmark">Inlay</span>
        {inlayName ? (
          <>
            <span className="chrome-divider" aria-hidden />
            <h1 className="chrome-name">{inlayName}</h1>
            <SyncCapsule />
          </>
        ) : (
          loading && (
            <>
              <span className="chrome-divider" aria-hidden />
              <span className="skeleton-line" aria-hidden />
            </>
          )
        )}
      </div>
      <div className="chrome-right">
        {refining > 0 && (
          <div className="chrome-panel" role="status">
            <span className="tag tag-accent">
              <span className="tag-dot" aria-hidden />
              {refining} {refining === 1 ? "tile" : "tiles"} refining
            </span>
          </div>
        )}
        {onSearch && (
          <button type="button" className="chrome-panel search-pill" onClick={onSearch}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
              <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1.3" />
              <path
                d="M10.4 10.4L14 14"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            <span>Search</span>
            <kbd className="kbd">⌘K</kbd>
          </button>
        )}
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect
        x="1.2"
        y="1.2"
        width="13.6"
        height="13.6"
        rx="4"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <rect x="4.6" y="4.6" width="6.8" height="6.8" rx="2" fill="var(--accent)" />
    </svg>
  );
}

const SYNC_LABELS: Record<SyncState, string> = {
  synced: "Synced to cloud",
  saving: "Saving edits…",
  offline: "Offline · Saved",
};

/**
 * The system health capsule (spec 09): saving while an api write is in flight, offline
 * (amber, since edits are kept in the browser) when the browser has no network.
 */
function SyncCapsule() {
  const state = useSyncState();
  return (
    <span role="status" aria-label="Sync" className="capsule" data-state={state}>
      <span className="capsule-ring" aria-hidden />
      <span className="mono-label">{SYNC_LABELS[state]}</span>
    </span>
  );
}
