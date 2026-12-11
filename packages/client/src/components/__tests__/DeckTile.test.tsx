import type { Tile } from "@inlay/shared";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClusterGradeContext } from "../../hooks/useClusterGrade";
import { testInlay } from "../../test/fixtures";
import { DeckTile } from "../DeckTile";

type DeckTileData = Extract<Tile, { kind: "deck" }>;
const deck = testInlay.tiles.find((t) => t.id === "t-deck") as DeckTileData;

function renderDeck(update = vi.fn()) {
  render(
    <ClusterGradeContext value={{ get: () => deck.content, update }}>
      <DeckTile tile={deck} />
    </ClusterGradeContext>,
  );
  return update;
}

describe("DeckTile", () => {
  it("shows the drift dial, sliders and grade", () => {
    renderDeck();
    const dial = screen.getByRole("meter", { name: "Creative drift" });
    expect(dial).toHaveAttribute("aria-valuenow", "0.5");
    expect(screen.getByText(".50")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Density" })).toHaveValue("0.25");
    expect(screen.getByRole("slider", { name: "Mist" })).toHaveValue("1");
    expect(screen.getByRole("radio", { name: "Silver" })).toBeChecked();
  });

  it("sends slider moves and grade choices to the cluster", async () => {
    const update = renderDeck();
    fireEvent.change(screen.getByRole("slider", { name: "Grain" }), { target: { value: "0.4" } });
    expect(update).toHaveBeenCalledWith("c-1", { grain: 0.4 });

    await userEvent.click(screen.getByText("Sodium"));
    expect(update).toHaveBeenCalledWith("c-1", { grade: "sodium" });
  });
});
