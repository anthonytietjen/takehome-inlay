import { useActiveJobCount } from "../hooks/useActiveJobCount";

/** Floating chrome over the canvas (spec 03): wordmark, inlay name, sync and refining state. */
export function AppChrome({ inlayName }: { inlayName: string }) {
  const refining = useActiveJobCount();

  return (
    <header className="chrome">
      <div className="chrome-panel">
        <Logo />
        <span className="chrome-wordmark">Inlay</span>
        <span className="chrome-divider" aria-hidden />
        <h1 className="chrome-name">{inlayName}</h1>
        <span className="capsule">
          <span className="capsule-ring" aria-hidden />
          <span className="mono-label">Synced to cloud</span>
        </span>
      </div>
      {refining > 0 && (
        <div className="chrome-panel chrome-right" role="status">
          <span className="tag tag-accent">
            <span className="tag-dot" aria-hidden />
            {refining} {refining === 1 ? "tile" : "tiles"} refining
          </span>
        </div>
      )}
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
