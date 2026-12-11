import type { Tile, TileStatus } from "@inlay/shared";

export const KIND_LABELS: Record<Tile["kind"], string> = {
  image: "Image",
  thought: "Thought",
  mood: "Mood",
  deck: "Deck",
};

/** Pill text for each status, as in the design (shown uppercase). */
export const STATUS_LABELS: Record<TileStatus, string> = {
  resting: "Resting",
  queued: "Queued",
  refining: "Refining",
  needs_you: "Needs you",
};
