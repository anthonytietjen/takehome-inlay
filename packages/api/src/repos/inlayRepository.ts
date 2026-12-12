import {
  searchInlay,
  type InlayDetail,
  type SearchQuery,
  type SearchResponse,
  type Tile,
} from "@inlay/shared";

/**
 * Data access for inlays. Routes depend on this interface only, so the
 * in-memory version can be swapped for a database (e.g. Postgres) later.
 */
export interface InlayRepository {
  getInlayDetail(id: string): Promise<InlayDetail | null>;
  getTile(id: string): Promise<Tile | null>;
  /** Searches one inlay's tiles and clusters, or null when there's no such inlay. */
  search(id: string, query: SearchQuery): Promise<SearchResponse | null>;
}

/** Keeps inlays in memory, seeded at startup. Data resets when the process restarts. */
export class InMemoryInlayRepository implements InlayRepository {
  private readonly inlays: Map<string, InlayDetail>;

  constructor(seed: InlayDetail[]) {
    // Copy the seed so changes never leak back into it (tests create fresh repositories).
    this.inlays = new Map(seed.map((detail) => [detail.inlay.id, structuredClone(detail)]));
  }

  async getInlayDetail(id: string): Promise<InlayDetail | null> {
    const detail = this.inlays.get(id);
    return detail ? structuredClone(detail) : null;
  }

  /** Runs the shared matcher over the stored inlay. A database would use full-text search here. */
  async search(id: string, query: SearchQuery): Promise<SearchResponse | null> {
    const detail = this.inlays.get(id);
    return detail ? searchInlay(query, detail.tiles, detail.clusters) : null;
  }

  async getTile(id: string): Promise<Tile | null> {
    for (const detail of this.inlays.values()) {
      const tile = detail.tiles.find((t) => t.id === id);
      if (tile) return structuredClone(tile);
    }
    return null;
  }
}
