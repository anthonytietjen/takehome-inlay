import {
  findMatch,
  matchTiles,
  readingOrder,
  type Cluster,
  type Match,
  type SearchResponse,
  type Tile,
  type TileHit,
} from "@inlay/shared";

export { findMatch, type Match };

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

/** What the api found, and which tiles and clusters it knows about. */
export type ServerSearch = {
  response: SearchResponse | null;
  tileIds: ReadonlySet<string>;
  clusterIds: ReadonlySet<string>;
};

/**
 * The omnibar's results (spec 06). The api searches the tiles and clusters it stores
 * (`server`); tiles and clusters laid in this browser are searched here with the same
 * shared matcher. Hits are shown where the tiles are now, and a stored tile deleted
 * here is left out. Without `server`, everything is searched here.
 *
 * Tiles whose title matches come first; otherwise results keep reading order. Clusters
 * match by name or by holding a matching tile.
 */
export function searchResults(
  query: string,
  tiles: Tile[],
  clusters: Cluster[],
  server?: ServerSearch,
): SearchResults {
  const q = query.trim();
  if (!q) return { tiles: [], clusters: [] };
  const stored = (t: Tile) => server?.tileIds.has(t.id) ?? false;

  const hits: TileHit[] = [
    ...(server?.response?.tiles ?? []),
    ...matchTiles(
      q,
      tiles.filter((t) => !stored(t)),
    ),
  ];
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const clusterName = new Map(clusters.map((c) => [c.id, c.name]));
  const found = hits.flatMap((hit): TileResult[] => {
    const tile = byId.get(hit.tileId);
    if (!tile) return [];
    const context = (tile.clusterId && clusterName.get(tile.clusterId)) || "Floating";
    return [{ tile, context, where: hit.where, text: hit.text, onTitle: hit.onTitle }];
  });
  const ordered = (list: TileResult[]) => list.sort((a, b) => readingOrder(a.tile, b.tile));
  const results = [
    ...ordered(found.filter((r) => r.onTitle)),
    ...ordered(found.filter((r) => !r.onTitle)),
  ];

  const serverNames = new Map(
    (server?.response?.clusters ?? []).map((hit) => [hit.clusterId, hit.name]),
  );
  const holding = new Set(results.map((r) => r.tile.clusterId));
  return {
    tiles: results,
    clusters: clusters.flatMap((cluster) => {
      const name = server?.clusterIds.has(cluster.id)
        ? (serverNames.get(cluster.id) ?? null)
        : findMatch(cluster.name, q);
      if (!name && !holding.has(cluster.id)) return [];
      const tileCount = tiles.filter((t) => t.clusterId === cluster.id).length;
      return tileCount > 0 ? [{ cluster, tileCount, name }] : [];
    }),
  };
}
