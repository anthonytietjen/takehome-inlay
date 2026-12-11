import { useInlay } from "../hooks/useInlay";
import { ApiError } from "../utils/apiClient";
import { AppChrome } from "./AppChrome";
import { Canvas } from "./Canvas";

/** Loads an inlay and shows its loading, error, empty or loaded state. */
export function InlayView({ inlayId }: { inlayId: string }) {
  const inlay = useInlay(inlayId);

  if (inlay.isPending) {
    return (
      <main>
        <p role="status" className="state mono-data muted">
          Loading inlay…
        </p>
      </main>
    );
  }

  if (inlay.isError) {
    const { error } = inlay;
    return (
      <main>
        <div role="alert" className="state dialog">
          <span className="tag tag-signal">Needs you</span>
          <p className="body">{error.message}</p>
          {error instanceof ApiError && error.requestId && (
            <p className="mono-data muted">Request {error.requestId}</p>
          )}
          <button
            type="button"
            className="button"
            onClick={() => inlay.refetch()}
            disabled={inlay.isFetching}
          >
            {inlay.isFetching ? "Retrying…" : "Retry"}
          </button>
        </div>
      </main>
    );
  }

  const { inlay: meta, tiles } = inlay.data;
  return (
    <>
      <AppChrome inlayName={meta.name} />
      <main>
        {tiles.length === 0 ? (
          <p className="state body muted">This inlay is empty.</p>
        ) : (
          <Canvas detail={inlay.data} />
        )}
      </main>
    </>
  );
}
