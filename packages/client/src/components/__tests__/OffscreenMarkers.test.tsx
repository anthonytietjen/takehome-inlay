import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { testInlay } from "../../test/fixtures";
import { OffscreenMarkers } from "../OffscreenMarkers";

const cluster = testInlay.clusters[0]!;
const viewport = { width: 1000, height: 700 };

function renderAt(rect: { x: number; y: number; w: number; h: number }, tiles = 3) {
  const onFly = vi.fn();
  render(
    <OffscreenMarkers
      clusters={[{ cluster, rect, tiles }]}
      view={{ x: 0, y: 0, w: 1000, h: 700 }}
      viewport={viewport}
      onFly={onFly}
    />,
  );
  return onFly;
}

describe("OffscreenMarkers", () => {
  it("shows nothing for a cluster in view", () => {
    renderAt({ x: 100, y: 100, w: 300, h: 200 });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("marks a cluster to the east with its name, distance and tiles, and flies there", async () => {
    const onFly = renderAt({ x: 2400, y: 250, w: 300, h: 200 });
    const marker = screen.getByRole("button", {
      name: new RegExp(`^${cluster.name}, 1400px east`),
    });
    expect(marker).toHaveAttribute("data-side", "east");
    expect(marker).toHaveTextContent("1400px east · 3 tiles");
    await userEvent.click(marker);
    expect(onFly).toHaveBeenCalledWith(cluster);
  });

  it("uses the compact form above and below", () => {
    renderAt({ x: 400, y: 1700, w: 200, h: 100 }, 1);
    const marker = screen.getByRole("button");
    expect(marker).toHaveAttribute("data-side", "south");
    expect(marker).toHaveTextContent(`${cluster.name} · 1000px`);
    expect(marker).toHaveAccessibleName(`${cluster.name}, 1000px south, 1 tile. Fly there`);
  });
});
