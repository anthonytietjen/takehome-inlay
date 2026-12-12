import { z } from "zod";
import { IdSchema, type Cluster, type Tile } from "./domain";

/**
 * Search (spec 06). The matching lives here so the api and the client run the same
 * code: the api searches what it stores, and the client searches tiles only it has.
 */

/** A piece of text with the matched part marked, for highlighting. */
export const MatchSchema = z.object({ before: z.string(), match: z.string(), after: z.string() });
export type Match = z.infer<typeof MatchSchema>;

export const SearchQuerySchema = z.object({
  q: z.string().trim().min(1, "q is required").max(100),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

export const TileHitSchema = z.object({
  tileId: IdSchema,
  /** Where the match was: the kind (a title match), "line 3", "prompt", "style chip" or "moodboard". */
  where: z.string(),
  /** The matched text, cut down around the match. */
  text: MatchSchema,
  onTitle: z.boolean(),
});
export type TileHit = z.infer<typeof TileHitSchema>;

export const ClusterHitSchema = z.object({
  clusterId: IdSchema,
  /** The marked name when the name matched; null when the cluster only holds a match. */
  name: MatchSchema.nullable(),
});
export type ClusterHit = z.infer<typeof ClusterHitSchema>;

export const SearchResponseSchema = z.object({
  query: z.string(),
  limit: z.number().int(),
  /** Tiles that matched, before the limit. */
  total: z.number().int(),
  tiles: z.array(TileHitSchema),
  clusters: z.array(ClusterHitSchema),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

/** Characters kept on each side of a match in a long line. */
const CONTEXT = 28;

/** Marks the first case-insensitive occurrence of `query` in `text`, or null. */
export function findMatch(text: string, query: string): Match | null {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start < 0) return null;
  const end = start + query.length;
  const from = Math.max(0, start - CONTEXT);
  const to = Math.min(text.length, end + CONTEXT);
  return {
    before: (from > 0 ? "…" : "") + text.slice(from, start),
    match: text.slice(start, end),
    after: text.slice(end, to) + (to < text.length ? "…" : ""),
  };
}

/** The tile's searchable text, in the order it's tried: title first. */
function fields(tile: Tile): { where: string; text: string }[] {
  const title = { where: tile.kind, text: tile.title };
  switch (tile.kind) {
    case "thought":
      return [title, ...tile.content.beats.map((text, i) => ({ where: `line ${i + 1}`, text }))];
    case "image":
      return [
        title,
        { where: "prompt", text: tile.content.prompt },
        ...tile.content.chips.map((text) => ({ where: "style chip", text })),
      ];
    case "mood":
      return [title, { where: "moodboard", text: tile.content.label }];
    case "deck":
      return [title];
  }
}

/** Reading order: top to bottom, then left to right. */
export const readingOrder = (a: Pick<Tile, "x" | "y">, b: Pick<Tile, "x" | "y">) =>
  a.y - b.y || a.x - b.x;

/**
 * Tiles matching `query` by title, beats, prompt, chips or label: one hit per tile,
 * title matches first, otherwise in reading order.
 */
export function matchTiles(query: string, tiles: Tile[]): TileHit[] {
  const q = query.trim();
  if (!q) return [];
  const hits: TileHit[] = [];
  for (const tile of [...tiles].sort(readingOrder)) {
    for (const [i, field] of fields(tile).entries()) {
      const text = findMatch(field.text, q);
      if (!text) continue;
      hits.push({ tileId: tile.id, where: field.where, text, onTitle: i === 0 });
      break;
    }
  }
  return [...hits.filter((h) => h.onTitle), ...hits.filter((h) => !h.onTitle)];
}

/** Clusters that match by name or hold a matching tile, in their own order. */
export function matchClusters(
  query: string,
  clusters: Cluster[],
  tiles: Tile[],
  hits: TileHit[],
): ClusterHit[] {
  const q = query.trim();
  if (!q) return [];
  const hitIds = new Set(hits.map((h) => h.tileId));
  const holding = new Set(tiles.filter((t) => hitIds.has(t.id)).map((t) => t.clusterId));
  return clusters.flatMap((cluster) => {
    const name = findMatch(cluster.name, q);
    return name || holding.has(cluster.id) ? [{ clusterId: cluster.id, name }] : [];
  });
}

/** Searches an inlay's clusters and tiles, keeping the first `limit` tile hits. */
export function searchInlay(
  { q, limit }: SearchQuery,
  tiles: Tile[],
  clusters: Cluster[],
): SearchResponse {
  const hits = matchTiles(q, tiles);
  return {
    query: q,
    limit,
    total: hits.length,
    tiles: hits.slice(0, limit),
    clusters: matchClusters(q, clusters, tiles, hits),
  };
}
