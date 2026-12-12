import { useEffect, useRef, type KeyboardEvent } from "react";

/**
 * Keyboard for a small menu of `role=menuitem` buttons: focuses the first item on open,
 * arrows move (wrapping), Home and End jump, Esc or Tab closes, and focus goes back to
 * where it was when the menu closes without moving it elsewhere.
 */
export function useMenuKeys<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus();
    // Closing drops focus to the page: give it back to where it was.
    return () => {
      if (!document.activeElement || document.activeElement === document.body)
        opener?.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const items = [
      ...(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? []),
    ];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step) {
      items[(index + step + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      items[0]?.focus();
    } else if (e.key === "End") {
      items.at(-1)?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      onClose();
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  return { ref, onKeyDown };
}
