import type { Tile } from "@inlay/shared";

export type DeckSettings = Extract<Tile, { kind: "deck" }>["content"];

const GRADE_FILTERS: Record<DeckSettings["grade"], string> = {
  sodium: "sepia(0.35) saturate(1.15)",
  neutral: "saturate(1)",
  silver: "grayscale(1)",
};

const round = (n: number) => Number(n.toFixed(2));

/**
 * How a cluster's deck grades its image plates (spec 02: "moving a slider re-grades
 * the linked image plates live"). Grade sets the colour, density the contrast,
 * mist a soft lift. Grain and mist also drive overlays (see gradeOverlays).
 */
export function gradeFilter({ grade, density, mist }: DeckSettings): string {
  return `${GRADE_FILTERS[grade]} contrast(${round(0.8 + density * 0.4)}) brightness(${round(0.95 + mist * 0.1)})`;
}

/** Opacity of the grain and mist overlays on a graded plate. */
export function gradeOverlays({ grain, mist }: DeckSettings) {
  return { grain: round(grain * 0.5), mist: round(mist * 0.25) };
}

/** Slider values stay on a 0.01 grid within 0 to 1. */
export function clampUnit(value: number): number {
  return round(Math.min(1, Math.max(0, value)));
}
