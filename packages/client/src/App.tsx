import { InlayView } from "./components/InlayView";

/** One seeded inlay for now. Picking between inlays can come later. */
const INLAY_ID = "descent";

export function App() {
  return (
    <main className="app">
      <InlayView inlayId={INLAY_ID} />
    </main>
  );
}
