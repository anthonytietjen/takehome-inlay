import type { InlayDetail } from "@inlay/shared";

/** The image a finished generation delivers for each tile (mock results from the design). */
export const generatedImages: Readonly<Record<string, string>> = {
  "shaft-mouth-dusk": "/images/shaft-mouth-dusk.png",
  "helmet-lamp-cu": "/images/helmet-lamp-cu.png",
  "chamber-plate-02": "/images/chamber-figure.png",
};

/** Used when a tile has no mock result of its own. */
export const defaultGeneratedImage = "/images/chamber-empty.png";

/** Tiles whose first generation fails ("Generation timed out"); a retry succeeds. */
export const failOnFirstAttempt: ReadonlySet<string> = new Set(["chamber-plate-02"]);

/**
 * The "Descent" scene from the design handoff (specs/inlay-spec.md, 03. Reference canvas),
 * laid out on the reference grid: columns 268/316/316, rows 188/202/156, gap 8.
 * Images are the design handoff's mock "generated" images, served by the client from /images.
 */
export const seedInlays: InlayDetail[] = [
  {
    inlay: {
      id: "descent",
      name: "Descent: concept board",
      updatedAt: "2026-12-11T09:00:00.000Z",
    },
    clusters: [{ id: "act-1", name: "Act I: The Descent" }],
    // The moodboard feeds the chamber plate's style.
    links: [{ id: "link-sodium-chamber", from: "sodium-and-stone", to: "chamber-plate-02" }],
    // The thread from the design (spec 10), pinned over the shaft mouth plate.
    comments: [
      {
        id: "comment-mist",
        x: 470,
        y: 120,
        messages: [
          {
            id: "comment-mist-1",
            author: "Jordan",
            text: "The lamp is doing all the work here. Can we pull the mist back 20% so the headframe silhouette reads? @mara",
            at: "2026-12-11T08:56:00.000Z",
          },
        ],
      },
    ],
    tiles: [
      {
        id: "act-1-beats",
        clusterId: "act-1",
        kind: "thought",
        title: "Act I: Beats",
        status: "resting",
        x: 0,
        y: 0,
        w: 268,
        h: 398,
        content: {
          beats: [
            "Cold open: the shaft mouth at dusk, lamp the only warm thing for a mile",
            "Mara descends alone: four hundred metres",
            "Radio dies at the halfway mark",
            "The chamber: something down there is already lit",
            "Cut to black on the lamp failing",
          ],
        },
      },
      {
        id: "shaft-mouth-dusk",
        clusterId: "act-1",
        kind: "image",
        title: "EXT. Shaft Mouth: Dusk",
        status: "resting",
        x: 276,
        y: 0,
        w: 316,
        h: 398,
        content: {
          prompt: "a mining shaft mouth at dusk, one sodium lamp, volumetric mist",
          chips: ["35mm Film", "Volumetric Mist", "Low Key", "Sodium", "Wide"],
          aspectRatio: "16:9",
          variationKey: 4471,
          imageUrl: "/images/shaft-mouth-dusk.png",
        },
      },
      {
        id: "sodium-and-stone",
        clusterId: "act-1",
        kind: "mood",
        title: "Sodium & stone",
        status: "resting",
        x: 600,
        y: 0,
        w: 316,
        h: 188,
        content: {
          label: "Style reference",
          pins: [
            { imageUrl: "/images/mood-wet-stone.png" },
            { imageUrl: "/images/mood-corrugated-shadow.png" },
            { imageUrl: "/images/mood-sodium-glow.png" },
            { imageUrl: "/images/mood-crystals.png" },
          ],
          totalPins: 19,
        },
      },
      {
        id: "helmet-lamp-cu",
        clusterId: "act-1",
        kind: "image",
        title: "Helmet lamp: CU",
        status: "resting",
        x: 600,
        y: 196,
        w: 316,
        h: 202,
        content: {
          prompt: "helmet lamp close-up, beam cutting through dust",
          chips: ["35mm Film", "Low Key"],
          aspectRatio: "4:5",
          variationKey: 1188,
          imageUrl: "/images/helmet-lamp-cu.png",
        },
      },
      {
        id: "act-1-grade",
        clusterId: "act-1",
        kind: "deck",
        title: "Cluster Deck: Act I grade",
        status: "resting",
        x: 0,
        y: 406,
        w: 592,
        h: 156,
        content: {
          drift: 0.42,
          density: 0.6,
          grain: 0.35,
          mist: 0.7,
          grade: "sodium",
        },
      },
      {
        // Seeded failure demo: its first generation fails, and Retry succeeds.
        id: "chamber-plate-02",
        clusterId: null,
        kind: "image",
        title: "Chamber: plate 02 (fails once, retry works)",
        status: "resting",
        x: 1006,
        y: 348,
        w: 288,
        h: 200,
        content: {
          prompt: "the chamber below, something already lit, a lone figure",
          chips: ["35mm Film", "Cool Violet"],
          aspectRatio: "16:9",
          variationKey: 2207,
          imageUrl: null,
        },
      },
    ],
  },
  {
    // An inlay with nothing laid yet, for the first-run empty state (spec 07).
    inlay: { id: "first-run", name: "Untitled inlay", updatedAt: "2026-12-11T09:00:00.000Z" },
    clusters: [],
    tiles: [],
    links: [],
    comments: [],
  },
];
