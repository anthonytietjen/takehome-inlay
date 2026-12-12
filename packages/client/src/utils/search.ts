import type { Cluster, Tile } from "@inlay/shared";
import { KIND_LABELS } from "./tileLabels";

/** A piece of text with the matched part marked, for highlighting. */
export type Match = { before: string; match: string; after: string };

export type TileResult = {
  tile: Tile;
  /** The cluster the tile sits in, or "Floating". */
  context: string;
  /** Where the match was, e.g. "line 3", "prompt" or the kind, when it matched the title. */
  where: string;
  /** The matched text, cut down around the match. */
  text: Match;
  /** True when the match is in the title. */
  onTitle: boolean;
};

export type ClusterResult = { cluster: Cluster; tileCount: number; name: Match | null };

export type SearchResults = { tiles: TileResult[]; clusters: ClusterResult[] };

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
  const kind = KIND_LABELS[tile.kind].toLowerCase();
  const title = { where: kind, text: tile.title };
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

/**
 * Searches an inlay (spec 06): tiles by title, beats, prompt, chips and labels, and
 * clusters by name or by holding a matching tile. Tiles whose title matches come first;
 * otherwise results keep reading order. One result per tile.
 */
export function searchInlay(query: string, tiles: Tile[], clusters: Cluster[]): SearchResults {
  const q = query.trim();
  if (!q) return { tiles: [], clusters: [] };
  const clusterName = new Map(clusters.map((c) => [c.id, c.name]));
  const ordered = [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);

  const found: TileResult[] = [];
  for (const tile of ordered) {
    for (const [i, field] of fields(tile).entries()) {
      const text = findMatch(field.text, q);
      if (!text) continue;
      found.push({
        tile,
        context: (tile.clusterId && clusterName.get(tile.clusterId)) || "Floating",
        where: field.where,
        text,
        onTitle: i === 0,
      });
      break;
    }
  }
  const results = [...found.filter((r) => r.onTitle), ...found.filter((r) => !r.onTitle)];

  const matchedClusters = new Set(found.map((r) => r.tile.clusterId));
  return {
    tiles: results,
    clusters: clusters.flatMap((cluster) => {
      const name = findMatch(cluster.name, q);
      if (!name && !matchedClusters.has(cluster.id)) return [];
      const tileCount = tiles.filter((t) => t.clusterId === cluster.id).length;
      return tileCount > 0 ? [{ cluster, tileCount, name }] : [];
    }),
  };
}
