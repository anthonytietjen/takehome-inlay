import type { InlayDetail } from "@inlay/shared";

/**
 * Data access for inlays. Routes depend on this interface only, so the
 * in-memory version can be swapped for a database (e.g. Postgres) later.
 */
export interface InlayRepository {
  getInlayDetail(id: string): Promise<InlayDetail | null>;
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
}
