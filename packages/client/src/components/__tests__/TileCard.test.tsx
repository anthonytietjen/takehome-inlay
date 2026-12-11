import type { Tile } from "@inlay/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { testInlay } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { TileCard } from "../TileCard";

const tile = (id: string) => testInlay.tiles.find((t) => t.id === id) as Tile;

describe("TileCard", () => {
  it("shows a thought tile's beats", () => {
    render(<TileCard tile={tile("t-thought")} />);
    const card = screen.getByRole("article", { name: "Beats" });
    expect(card).toHaveAttribute("aria-roledescription", "Thought tile");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "First beat",
      "Second beat",
    ]);
    expect(screen.getByText("2 beats")).toBeInTheDocument();
  });

  it("draws image tiles with ImageTile", () => {
    renderWithQuery(<TileCard tile={tile("t-image")} />);
    expect(screen.getByRole("img", { name: "a wide shot" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vary" })).toBeInTheDocument();
  });

  it("shows a mood tile's pins, label and pin count", () => {
    render(<TileCard tile={tile("t-mood")} />);
    expect(screen.getByText("Style reference")).toBeInTheDocument();
    expect(screen.getByText("+7")).toBeInTheDocument();
  });

  it("shows a deck tile's settings", () => {
    render(<TileCard tile={tile("t-deck")} />);
    expect(screen.getByText("0.25")).toBeInTheDocument();
    expect(screen.getByText("silver")).toBeInTheDocument();
  });
});
