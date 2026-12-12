import type { RefObject } from "react";
import { centreOf, tierOf, type Camera } from "../utils/camera";

/**
 * The bottom readout (spec 03): where the camera is, in canvas coordinates, and the
 * zoom tier. The zoom button cycles the spec's presets; Reset view fits the scene;
 * Reset scene clears the tiles laid on it.
 */
export function CameraReadout({
  camera,
  viewport,
  onCycleZoom,
  onReset,
  onShowShortcuts,
  onResetScene,
  resetSceneLabel = "Reset scene",
}: {
  camera: Camera;
  viewport: RefObject<HTMLElement | null>;
  onCycleZoom: () => void;
  onReset: () => void;
  onShowShortcuts: () => void;
  /** Clears the tiles laid on the canvas. Shown only when there are some. */
  onResetScene?: () => void;
  resetSceneLabel?: string;
}) {
  const el = viewport.current;
  const { x, y } = centreOf(camera, {
    width: el?.clientWidth ?? 0,
    height: el?.clientHeight ?? 0,
  });
  const tier = tierOf(camera.zoom);
  const percent = `${Math.round(camera.zoom * 100)}%`;

  return (
    <>
      <div className="readout readout-left">
        <button type="button" className="readout-button mono-label" onClick={onReset}>
          Reset view <kbd className="kbd">⇧1</kbd>
        </button>
        <button
          type="button"
          className="readout-button mono-label"
          onClick={onShowShortcuts}
          aria-label="Keyboard shortcuts"
        >
          Keys <kbd className="kbd">?</kbd>
        </button>
        {onResetScene && (
          <button type="button" className="readout-button mono-label" onClick={onResetScene}>
            {resetSceneLabel}
          </button>
        )}
      </div>
      <div className="readout readout-right mono-data" data-testid="camera-readout">
        <span className="readout-coords" data-testid="coords">
          X: {x}&nbsp;&nbsp;Y: {y}
        </span>
        <span className="chrome-divider" aria-hidden />
        <button
          type="button"
          className="readout-button mono-label"
          onClick={onCycleZoom}
          aria-label={`Zoom: ${tier} ${percent}. Next preset`}
        >
          <span data-testid="zoom-tier">{tier}</span>
          <span className="muted" data-testid="zoom-level">
            {percent}
          </span>
        </button>
      </div>
    </>
  );
}
