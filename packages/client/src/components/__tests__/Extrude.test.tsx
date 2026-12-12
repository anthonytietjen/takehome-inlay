import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExtrudeBeads, ExtrudeGhost, ExtrudePicker } from "../Extrude";

const tile = { id: "t", x: 100, y: 50, w: 200, h: 100 };

describe("ExtrudeBeads", () => {
  it("puts a bead at the midpoint of each side given, and extrudes that way", async () => {
    const onExtrude = vi.fn();
    render(
      <ExtrudeBeads
        tile={tile}
        sides={["north", "east"]}
        onExtrude={onExtrude}
        onDrag={vi.fn()}
        onDragEnd={vi.fn()}
      />,
    );
    const east = screen.getByRole("button", { name: "Extrude east" });
    expect(east).toHaveStyle({ left: "300px", top: "100px" });
    expect(screen.getByRole("button", { name: "Extrude north" })).toHaveStyle({
      left: "200px",
      top: "50px",
    });
    expect(screen.queryByRole("button", { name: "Extrude west" })).not.toBeInTheDocument();
    await userEvent.click(east);
    expect(onExtrude).toHaveBeenCalledWith("east");
  });
});

describe("ExtrudeBeads dragging", () => {
  it("reports the pointer past a 3px threshold, ends the drag, and skips the click", async () => {
    const onExtrude = vi.fn();
    const onDrag = vi.fn();
    const onDragEnd = vi.fn();
    render(
      <ExtrudeBeads
        tile={tile}
        sides={["east"]}
        onExtrude={onExtrude}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
      />,
    );
    const bead = screen.getByRole("button", { name: "Extrude east" });
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: bead, coords: { clientX: 0, clientY: 0 } },
      { target: bead, coords: { clientX: 2, clientY: 0 } },
      { target: bead, coords: { clientX: 40, clientY: 0 } },
      { keys: "[/MouseLeft]", target: bead },
    ]);
    expect(onDrag).toHaveBeenCalledTimes(1);
    expect(onDrag).toHaveBeenCalledWith("east", { x: 40, y: 0 });
    expect(onDragEnd).toHaveBeenCalledWith("east");
    expect(onExtrude).not.toHaveBeenCalled();
  });
});

describe("ExtrudeGhost", () => {
  it("shows its size, or the live readout while pulled", () => {
    const { rerender } = render(
      <ExtrudeGhost rect={{ x: 0, y: 0, w: 168, h: 196 }} locked={false} />,
    );
    expect(screen.getByTestId("extrude-ghost")).toHaveTextContent("168 × 196");
    rerender(<ExtrudeGhost rect={{ x: 0, y: 0, w: 196, h: 196 }} label="1:1 · 196 × 196" locked />);
    expect(screen.getByTestId("extrude-ghost")).toHaveTextContent("1:1 · 196 × 196");
    expect(screen.getByTestId("extrude-ghost")).toHaveClass("extrude-ghost-locked");
  });
});

describe("ExtrudePicker", () => {
  it("offers Image, Thought and Mood, and picks with the demo title", async () => {
    const onPick = vi.fn();
    render(<ExtrudePicker at={{ x: 10, y: 10 }} onPick={onPick} onClose={vi.fn()} />);
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "Image",
      "Thought",
      "Mood",
    ]);
    expect(screen.getByRole("menuitem", { name: "Image" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{Enter}");
    expect(onPick).toHaveBeenCalledWith("mood", "New moodboard");
  });

  it("cancels on Esc and on a click outside", async () => {
    const onClose = vi.fn();
    render(<ExtrudePicker at={{ x: 10, y: 10 }} onPick={vi.fn()} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({
      keys: "[MouseLeft>]",
      target: screen.getByRole("menu").parentElement!,
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
