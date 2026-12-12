import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FirstRun } from "../FirstRun";

describe("FirstRun", () => {
  it("shows the heading, the hint and the three presets", async () => {
    const onPick = vi.fn();
    render(<FirstRun onPick={onPick} />);
    expect(screen.getByRole("heading", { name: "Lay your first inlay" })).toBeInTheDocument();
    expect(screen.getByText(/Right-click anywhere on the canvas/)).toBeInTheDocument();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "+ Story outline & script",
      "+ Moodboard & aesthetic deck",
      "+ Freeform concept board",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Moodboard & aesthetic deck" }));
    expect(onPick).toHaveBeenCalledWith("moodboard");
  });
});
