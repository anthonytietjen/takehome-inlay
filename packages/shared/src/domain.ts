import { z } from "zod";

/** Ids are lowercase slugs, e.g. "descent" or "tile-shaft-mouth". */
export const IdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase slug (a-z, 0-9 and dashes)");

export const TileKindSchema = z.enum(["image", "thought", "mood", "deck"]);
export type TileKind = z.infer<typeof TileKindSchema>;

/** Matches the design's status pills: RESTING, QUEUED, REFINING, NEEDS YOU. */
export const TileStatusSchema = z.enum(["resting", "queued", "refining", "needs_you"]);
export type TileStatus = z.infer<typeof TileStatusSchema>;

const unit = z.number().min(0).max(1);

const TileBaseSchema = z.object({
  id: IdSchema,
  /** null for a floating tile that is not joined to a cluster. */
  clusterId: IdSchema.nullable(),
  title: z.string().min(1),
  status: TileStatusSchema,
  /** Position and size on the canvas, in canvas pixels. */
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
});

export const ImageTileSchema = TileBaseSchema.extend({
  kind: z.literal("image"),
  content: z.object({
    prompt: z.string(),
    chips: z.array(z.string()),
    aspectRatio: z.enum(["16:9", "1:1", "9:16", "4:5"]),
    variationKey: z.number().int().nonnegative(),
    /** null until a generation has delivered an image. */
    imageUrl: z.string().nullable(),
  }),
});

export const ThoughtTileSchema = TileBaseSchema.extend({
  kind: z.literal("thought"),
  content: z.object({
    beats: z.array(z.string()),
  }),
});

export const MoodTileSchema = TileBaseSchema.extend({
  kind: z.literal("mood"),
  content: z.object({
    label: z.string(),
    pins: z.array(z.object({ imageUrl: z.string().nullable() })),
    /** Pins on the board, including ones not shown in the tile. */
    totalPins: z.number().int().nonnegative(),
  }),
});

export const DeckTileSchema = TileBaseSchema.extend({
  kind: z.literal("deck"),
  content: z.object({
    drift: unit,
    density: unit,
    grain: unit,
    mist: unit,
    grade: z.enum(["sodium", "neutral", "silver"]),
  }),
});

/** A tile is one of four kinds; `kind` decides the shape of `content`. */
export const TileSchema = z.discriminatedUnion("kind", [
  ImageTileSchema,
  ThoughtTileSchema,
  MoodTileSchema,
  DeckTileSchema,
]);
export type Tile = z.infer<typeof TileSchema>;

export const ClusterSchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
});
export type Cluster = z.infer<typeof ClusterSchema>;

/** A filament (spec 05): a reference link from one tile to another, e.g. a moodboard feeding an image's style. */
export const LinkSchema = z.object({
  id: IdSchema,
  from: IdSchema,
  to: IdSchema,
});
export type Link = z.infer<typeof LinkSchema>;

/** One message in a comment thread. */
export const CommentMessageSchema = z.object({
  id: IdSchema,
  author: z.string().min(1).max(40),
  text: z.string().min(1).max(2000),
  at: z.string().datetime(),
});
export type CommentMessage = z.infer<typeof CommentMessageSchema>;

/** A comment thread (spec 10): a pin at a canvas point and its messages, oldest first. */
export const CommentSchema = z.object({
  id: IdSchema,
  x: z.number(),
  y: z.number(),
  messages: z.array(CommentMessageSchema).min(1),
});
export type Comment = z.infer<typeof CommentSchema>;

export const InlaySchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
  updatedAt: z.string().datetime(),
});
export type Inlay = z.infer<typeof InlaySchema>;

/** Everything the canvas needs to draw one inlay. */
export const InlayDetailSchema = z.object({
  inlay: InlaySchema,
  clusters: z.array(ClusterSchema),
  tiles: z.array(TileSchema),
  links: z.array(LinkSchema),
  comments: z.array(CommentSchema),
});
export type InlayDetail = z.infer<typeof InlayDetailSchema>;

/** One image generation, from request to delivered or failed. */
export const GenerationJobSchema = z.object({
  id: IdSchema,
  tileId: IdSchema,
  status: z.enum(["queued", "refining", "done", "failed"]),
  /** 0 to 100 while refining. */
  progress: z.number().min(0).max(100),
  /** Plain-language cause when status is "failed". */
  error: z.string().optional(),
  /** The delivered image when status is "done". */
  imageUrl: z.string().optional(),
});
export type GenerationJob = z.infer<typeof GenerationJobSchema>;

/** Body of POST /api/tiles/:id/generate. A retry names the failed job it replaces. */
export const GenerateRequestSchema = z.object({
  retryOf: IdSchema.optional(),
});
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

/**
 * Body of POST /api/inlays/:id/tiles: what kind of tile to lay, centred on a canvas point.
 * An extruded tile also brings its size, the cluster it joins and its title.
 */
export const LayTileRequestSchema = z.object({
  kind: TileKindSchema,
  x: z.number(),
  y: z.number(),
  w: z.number().positive().max(4000).optional(),
  h: z.number().positive().max(4000).optional(),
  clusterId: IdSchema.nullable().optional(),
  title: z.string().trim().min(1).max(120).optional(),
});
export type LayTileRequest = z.infer<typeof LayTileRequestSchema>;

/** The three first-run presets (spec 07). */
export const StarterSchema = z.enum(["story", "moodboard", "freeform"]);
export type Starter = z.infer<typeof StarterSchema>;

/** Body of POST /api/inlays/:id/starters: which preset, centred on a canvas point. */
export const LayStarterRequestSchema = z.object({
  starter: StarterSchema,
  x: z.number(),
  y: z.number(),
});
export type LayStarterRequest = z.infer<typeof LayStarterRequestSchema>;

/** A starter cluster and its tiles. */
export const LaidStarterSchema = z.object({
  clusters: z.array(ClusterSchema),
  tiles: z.array(TileSchema),
});
export type LaidStarter = z.infer<typeof LaidStarterSchema>;
