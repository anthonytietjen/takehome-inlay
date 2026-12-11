import { useInlay } from "../hooks/useInlay";
import { ApiError } from "../utils/apiClient";
import { Canvas } from "./Canvas";

/** Loads an inlay and shows its loading, error, empty or loaded state. */
export function InlayView({ inlayId }: { inlayId: string }) {
  const inlay = useInlay(inlayId);

  if (inlay.isPending) {
    return (
      <p role="status" className="state data muted">
        Loading inlay…
      </p>
    );
  }

  if (inlay.isError) {
    const { error } = inlay;
    return (
      <div role="alert" className="state card">
        <span className="pill pill-signal">Needs you</span>
        <p className="body">{error.message}</p>
        {error instanceof ApiError && error.requestId && (
          <p className="data muted">Request {error.requestId}</p>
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
    );
  }

  const { inlay: meta, tiles } = inlay.data;
  return (
    <>
      <header className="topbar">
        <h1 className="topbar-title">{meta.name}</h1>
        <span className="data muted">{tiles.length} tiles</span>
      </header>
      {tiles.length === 0 ? (
        <p className="state body muted">This inlay is empty.</p>
      ) : (
        <Canvas detail={inlay.data} />
      )}
    </>
  );
}
