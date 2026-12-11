import type { Tile } from "@inlay/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { testInlay } from "../../test/fixtures";
import { TileCard } from "../TileCard";

const tile = (id: string) => testInlay.tiles.find((t) => t.id === id) as Tile;

describe("TileCard", () => {
  it("shows a thought tile's beats", () => {
    render(<TileCard tile={tile("t-thought")} />);
    const card = screen.getByRole("article", { name: "Beats" });
    expect(card).toHaveTextContent("Thought");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "First beat",
      "Second beat",
    ]);
  });

  it("shows an image tile's image and prompt", () => {
    render(<TileCard tile={tile("t-image")} />);
    expect(screen.getByRole("img", { name: "a wide shot" })).toHaveAttribute("src", "/shot.png");
    expect(screen.getByText("Refining")).toBeInTheDocument();
  });

  it("shows the aspect ratio while an image tile has no image yet", () => {
    render(<TileCard tile={tile("t-floating")} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("1:1")).toBeInTheDocument();
  });

  it("shows a mood tile's label and pin count", () => {
    render(<TileCard tile={tile("t-mood")} />);
    expect(screen.getByText("Style reference · 7 pins")).toBeInTheDocument();
    expect(screen.getByText("Queued")).toBeInTheDocument();
  });

  it("shows a deck tile's settings", () => {
    render(<TileCard tile={tile("t-deck")} />);
    expect(screen.getByText("0.25")).toBeInTheDocument();
    expect(screen.getByText("silver")).toBeInTheDocument();
  });

  it("marks a tile that needs attention with the signal pill", () => {
    render(<TileCard tile={tile("t-floating")} />);
    expect(screen.getByText("Needs you")).toHaveClass("pill-signal");
  });
});
