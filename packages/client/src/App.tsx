import { InlayView } from "./components/InlayView";

/** The seeded Descent board, unless the URL names another inlay (`?inlay=first-run`). */
const DEFAULT_INLAY_ID = "descent";

export function App() {
  const inlayId = new URLSearchParams(window.location.search).get("inlay") || DEFAULT_INLAY_ID;
  return <InlayView inlayId={inlayId} />;
}
