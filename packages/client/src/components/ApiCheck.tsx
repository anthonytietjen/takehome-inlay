import { endpoints } from "@inlay/shared";
import { useMutation } from "@tanstack/react-query";
import { ApiError, call } from "../utils/apiClient";

/** Hello world: one button that calls GET /api/health and shows each request state. */
export function ApiCheck() {
  const health = useMutation({ mutationFn: () => call(endpoints.health) });

  return (
    <section className="card" aria-labelledby="api-check-title">
      <p className="label">/ Hello world</p>
      <h1 id="api-check-title" className="title">
        Inlay
      </h1>
      <p className="body muted">Check that the client can reach the api.</p>

      <button
        type="button"
        className="button"
        onClick={() => health.mutate()}
        disabled={health.isPending}
      >
        {health.isPending ? "Checking…" : "Check api connection"}
      </button>

      <div role="status" className="result">
        {health.isSuccess && (
          <>
            <span className="pill">Connected</span>
            <p className="body">{health.data.message}</p>
            <p className="data muted">{health.data.time}</p>
          </>
        )}
        {health.isError && (
          <>
            <span className="pill pill-signal">Needs you</span>
            <p className="body">{health.error.message}</p>
            {health.error instanceof ApiError && health.error.requestId && (
              <p className="data muted">Request {health.error.requestId}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
