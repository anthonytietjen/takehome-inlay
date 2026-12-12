import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dock } from "../Dock";

describe("Dock", () => {
  it("shows the tools with the current one pressed, and Map as a toggle", async () => {
    const onTool = vi.fn();
    const onMap = vi.fn();
    render(<Dock tool="pan" onTool={onTool} mapOpen={false} onMap={onMap} empty={false} />);
    expect(screen.getByRole("toolbar", { name: "Tools" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pan" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Lasso" }));
    expect(onTool).toHaveBeenCalledWith("lasso");
    expect(screen.getByRole("button", { name: "Map" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(onMap).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(onTool).toHaveBeenCalledWith("link");
  });

  it("dims all tools when there is nothing to select", () => {
    render(<Dock tool="select" onTool={vi.fn()} mapOpen onMap={vi.fn()} empty />);
    for (const b of screen.getAllByRole("button")) {
      expect(b).toBeDisabled();
      expect(b).not.toHaveAttribute("aria-pressed");
    }
  });
});
