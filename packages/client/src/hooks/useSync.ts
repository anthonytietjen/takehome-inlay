import { useSyncExternalStore } from "react";

/**
 * Sync state for the header capsule (spec 09): api writes in flight, and whether the
 * browser is online. A tiny store outside React, so any code that writes to the api can
 * report it without threading props through the canvas.
 */
export type SyncState = "synced" | "saving" | "offline";

let writes = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Marks an api write as in flight until it settles; returns the same promise. */
export function trackWrite<T>(write: Promise<T>): Promise<T> {
  writes += 1;
  notify();
  return write.finally(() => {
    writes -= 1;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** Offline wins: edits are still saved in the browser. Then saving, then synced. */
export function syncState(online: boolean, inFlight: number): SyncState {
  if (!online) return "offline";
  return inFlight > 0 ? "saving" : "synced";
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, () => syncState(navigator.onLine, writes));
}
