import { z } from "zod";
import { CommentMessageSchema, CommentSchema, IdSchema, LinkSchema } from "./domain";

/**
 * Layout and comment edits. The mock api has no database, so it checks and stamps an
 * edit but doesn't store it: the browser keeps the result. Like job ids, the ids the
 * client makes carry enough to check without stored state.
 */

/** A canvas coordinate: finite, and within a generous bound. */
const Coordinate = z.number().finite().min(-1_000_000).max(1_000_000);

export const MoveTileRequestSchema = z.object({ x: Coordinate, y: Coordinate });
export type MoveTileRequest = z.infer<typeof MoveTileRequestSchema>;

export const TilePlacementSchema = z.object({
  id: IdSchema,
  x: z.number(),
  y: z.number(),
  updatedAt: z.string().datetime(),
});
export type TilePlacement = z.infer<typeof TilePlacementSchema>;

/** Body of `POST /api/inlays/:id/links`: the link, with the id the client made for it. */
export const LinkRequestSchema = LinkSchema.refine((link) => link.from !== link.to, {
  message: "A filament links two different tiles",
  path: ["to"],
});

export const CommentRequestSchema = CommentSchema;
export const MessageRequestSchema = CommentMessageSchema;

export const UpdateCommentRequestSchema = z.object({ resolved: z.boolean() });
export type UpdateCommentRequest = z.infer<typeof UpdateCommentRequestSchema>;

export const CommentStateSchema = z.object({
  id: IdSchema,
  resolved: z.boolean(),
  updatedAt: z.string().datetime(),
});
export type CommentState = z.infer<typeof CommentStateSchema>;

/** Ids the client makes: `link-<time>-<from>-<to>` and `comment-<time>`. */
export const isClientLinkId = (id: string) => /^link-[0-9a-z]+(?:-[0-9a-z]+)+$/.test(id);
export const isClientCommentId = (id: string) => /^comment-[0-9a-z]+$/.test(id);

/** Body of `POST /api/inlays/:id/clusters`: a name, and the tiles that make it up. */
export const CreateClusterRequestSchema = z.object({
  name: z.string().trim().min(1).max(60),
  tileIds: z.array(IdSchema).min(1).max(50),
});
export type CreateClusterRequest = z.infer<typeof CreateClusterRequestSchema>;

/** No content (a 204): the client reads it as null. */
export const NoContentSchema = z.null();
