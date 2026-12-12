import { useInlay } from "../hooks/useInlay";
import { useLaidTiles } from "../hooks/useLaidTiles";
import { ApiError } from "../utils/apiClient";
import { AppChrome } from "./AppChrome";
import { Canvas } from "./Canvas";

/** Loads an inlay and shows its loading, error, empty or loaded state. */
export function InlayView({ inlayId }: { inlayId: string }) {
  const inlay = useInlay(inlayId);
  const laid = useLaidTiles(inlayId);

  if (inlay.isPending) {
    return (
      <>
        <AppChrome loading />
        <main aria-busy="true">
          <SkeletonCanvas />
          <p role="status" className="state-note mono-label muted">
            Loading inlay…
          </p>
        </main>
      </>
    );
  }

  if (inlay.isError) {
    const { error } = inlay;
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <>
        <AppChrome />
        <main className="ground state-ground">
          <div role="alert" className="dialog">
            <span className="tag tag-signal">Needs you</span>
            {notFound ? (
              <>
                <h2 className="dialog-title">Inlay not found</h2>
                <p className="body muted">
                  There's no inlay called “{inlayId}”. It may have been moved, or the link is wrong.
                </p>
                <a className="button" href="/">
                  Open the Descent board
                </a>
              </>
            ) : (
              <>
                <h2 className="dialog-title">Couldn't load this inlay</h2>
                <p className="body muted">{error.message}</p>
                {error instanceof ApiError && error.requestId && (
                  <p className="mono-label muted">Request {error.requestId}</p>
                )}
                <button
                  type="button"
                  className="button"
                  onClick={() => inlay.refetch()}
                  disabled={inlay.isFetching}
                >
                  {inlay.isFetching ? "Retrying…" : "Retry"}
                </button>
              </>
            )}
          </div>
        </main>
      </>
    );
  }

  const { inlay: meta, tiles } = inlay.data;
  return (
    <>
      <AppChrome inlayName={meta.name} />
      <main>
        {tiles.length === 0 ? <EmptyInlay /> : <Canvas detail={inlay.data} laid={laid} />}
      </main>
    </>
  );
}

/** First run (spec 07): the empty canvas with Display type in the centre. */
function EmptyInlay() {
  return (
    <div className="ground state-ground" data-testid="canvas-ground">
      <div className="empty">
        <h2 className="display">Lay your first inlay</h2>
        <p className="caption muted">
          Drop an image, a thought or a prompt to start a cluster. Laying tiles arrives in a later
          build; for now, open the <a href="/">Descent board</a>.
        </p>
      </div>
    </div>
  );
}

/** The board's shape in frosted placeholders (spec 09 Queued), while the inlay loads. */
function SkeletonCanvas() {
  const tiles = [
    { left: 0, top: 0, width: 26, height: 64 },
    { left: 27, top: 0, width: 31, height: 64 },
    { left: 59, top: 0, width: 31, height: 30 },
    { left: 59, top: 32, width: 31, height: 32 },
    { left: 0, top: 66, width: 58, height: 34 },
  ];
  return (
    <div className="ground state-ground" data-testid="canvas-skeleton" aria-hidden>
      <div className="skeleton-board">
        <span className="skeleton-line skeleton-label" />
        <div className="skeleton-bed">
          {tiles.map((t, i) => (
            <span
              key={i}
              className="skeleton-tile"
              style={{
                left: `${t.left}%`,
                top: `${t.top}%`,
                width: `${t.width}%`,
                height: `${t.height}%`,
                animationDelay: `${i * 90}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
