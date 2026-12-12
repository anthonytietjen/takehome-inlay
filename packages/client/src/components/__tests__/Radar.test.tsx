import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { testInlay } from "../../test/fixtures";
import { Radar } from "../Radar";

const { tiles, clusters } = testInlay;
const scene = { x: 0, y: 0, w: 2000, h: 1000 };

function renderRadar(markers = new Map<string, "refining" | "failed">()) {
  const props = { onCentre: vi.fn(), onCluster: vi.fn() };
  render(
    <Radar
      tiles={tiles}
      clusters={clusters}
      scene={scene}
      view={{ x: 0, y: 0, w: 1000, h: 500 }}
      markers={markers}
      {...props}
    />,
  );
  return props;
}

describe("Radar", () => {
  it("draws the tiles, counts and you, and marks refining and failed tiles", () => {
    renderRadar(
      new Map([
        [tiles[0]!.id, "refining"],
        [tiles[1]!.id, "failed"],
      ]),
    );
    const panel = screen.getByRole("region", { name: "Altitude" });
    expect(panel).toHaveTextContent(/cluster/);
    expect(screen.getAllByTestId("radar-tile")).toHaveLength(tiles.length);
    expect(screen.getAllByTestId("radar-refining")).toHaveLength(1);
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByTestId("radar-you")).toBeInTheDocument();
  });

  it("flies to a cluster from its label, and centres on a press", async () => {
    const { onCluster, onCentre } = renderRadar();
    await userEvent.click(screen.getByRole("button", { name: `Fly to ${clusters[0]!.name}` }));
    expect(onCluster).toHaveBeenCalledWith(clusters[0]);
    expect(onCentre).not.toHaveBeenCalled();
    const map = screen.getByTestId("radar-map");
    // jsdom has no active pointers to capture.
    map.setPointerCapture = vi.fn();
    fireEvent.pointerDown(map, { button: 0, clientX: 148, clientY: 93 });
    fireEvent.pointerMove(map, { clientX: 150, clientY: 93 });
    fireEvent.pointerUp(map);
    fireEvent.pointerMove(map, { clientX: 160, clientY: 93 });
    expect(onCentre).toHaveBeenCalledTimes(2);
    expect(onCentre.mock.calls[0]![1]).toBe(false);
    expect(onCentre.mock.calls[1]![1]).toBe(true);
  });
});
