import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dock } from "../Dock";

describe("Dock", () => {
  it("shows the tools with the current one pressed, and Lasso and Map not built", async () => {
    const onTool = vi.fn();
    render(<Dock tool="pan" onTool={onTool} empty={false} />);
    expect(screen.getByRole("toolbar", { name: "Tools" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pan" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Lasso" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Map" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(onTool).toHaveBeenCalledWith("link");
  });

  it("dims all tools when there is nothing to select", () => {
    render(<Dock tool="select" onTool={vi.fn()} empty />);
    for (const b of screen.getAllByRole("button")) {
      expect(b).toBeDisabled();
      expect(b).not.toHaveAttribute("aria-pressed");
    }
  });
});
