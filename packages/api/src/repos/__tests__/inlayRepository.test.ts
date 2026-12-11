import { InlayDetailSchema } from "@inlay/shared";
import { describe, expect, it } from "vitest";
import { seedInlays } from "../../data/seed";
import { InMemoryInlayRepository } from "../inlayRepository";

describe("seed data", () => {
  it("matches the shared contract", () => {
    for (const detail of seedInlays) {
      expect(() => InlayDetailSchema.parse(detail)).not.toThrow();
    }
  });

  it("only references clusters that exist", () => {
    for (const { clusters, tiles } of seedInlays) {
      const clusterIds = new Set(clusters.map((c) => c.id));
      for (const tile of tiles) {
        if (tile.clusterId) expect(clusterIds).toContain(tile.clusterId);
      }
    }
  });
});

describe("InMemoryInlayRepository", () => {
  it("returns a seeded inlay with its clusters and tiles", async () => {
    const repo = new InMemoryInlayRepository(seedInlays);
    const detail = await repo.getInlayDetail("descent");
    expect(detail?.inlay.name).toBe("Descent: concept board");
    expect(detail?.tiles.length).toBeGreaterThan(0);
  });

  it("returns null for an unknown inlay", async () => {
    const repo = new InMemoryInlayRepository(seedInlays);
    expect(await repo.getInlayDetail("nope")).toBeNull();
  });

  it("returns copies, so callers can't change stored data", async () => {
    const repo = new InMemoryInlayRepository(seedInlays);
    const first = await repo.getInlayDetail("descent");
    first!.inlay.name = "changed";
    const second = await repo.getInlayDetail("descent");
    expect(second?.inlay.name).toBe("Descent: concept board");
  });
});
