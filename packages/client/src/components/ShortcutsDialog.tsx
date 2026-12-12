import { useEffect, useRef } from "react";

const SHORTCUTS: [keys: string[], action: string][] = [
  [["Tab", "⇧ Tab"], "Move through the canvas, its tiles and their controls"],
  [["← → ↑ ↓"], "On a tile: move to the next tile in that direction"],
  [["Enter"], "Go into a tile's controls"],
  [["Esc"], "Back out to the tile, then the canvas"],
  [["← → ↑ ↓"], "On the canvas: pan (hold ⇧ for bigger steps)"],
  [["⌥ ← → ↑ ↓"], "On a tile: extrude a new tile that way"],
  [["⇧ Enter", "Right-click"], "On the canvas: lay a tile (long-press on a phone)"],
  [["+", "-"], "Zoom in and out"],
  [["⇧ 1"], "Fit the whole inlay"],
  [["⌘ 0"], "Zoom to 100%"],
  [["Drag", "Scroll"], "Pan with a mouse, trackpad or finger"],
  [["V"], "Select tool: drag tiles and clusters"],
  [["H", "Hold Space"], "Pan tool: drag anywhere, even on a tile, to pan"],
  [["M"], "Show or hide the map (Altitude)"],
  [["S", "⇧ Click"], "On a tile: add it to the selection, or take it out"],
  [["⌘ A"], "Select all tiles"],
  [["⇧ ← → ↑ ↓", "⌫"], "With a selection: move it, or delete it (Esc clears it)"],
  [["Pinch", "⌘ Scroll"], "Zoom at the pointer"],
  [["⇧ ← → ↑ ↓"], "On a tile: move its cluster (or the tile) one step"],
  [["L"], "On a tile: link it to another (arrows aim, Enter links)"],
  [["Delete", "⌫"], "On a tile: delete it"],
  [["⌘ Z", "⇧ ⌘ Z"], "Undo and redo the last layout change"],
  [["⌘ K", "/"], "Search tiles and clusters, and fly to one"],
  [["?"], "Show this list"],
];

/** The keyboard shortcuts, in a native modal dialog (focus is trapped and restored, Esc closes). */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!open && dialog.open) {
      dialog.close?.();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="shortcuts"
      aria-labelledby="shortcuts-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="shortcuts-head">
        <h2 id="shortcuts-title" className="dialog-title">
          Keyboard shortcuts
        </h2>
        <button type="button" className="chip-button" onClick={onClose}>
          Close
        </button>
      </div>
      <dl className="shortcuts-list">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={action} className="shortcut">
            <dt>
              {keys.map((k) => (
                <kbd key={k} className="kbd">
                  {k}
                </kbd>
              ))}
            </dt>
            <dd className="caption muted">{action}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
