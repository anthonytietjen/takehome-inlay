import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RadialMenu } from "../RadialMenu";

function renderMenu() {
  const onPick = vi.fn();
  const onClose = vi.fn();
  render(<RadialMenu at={{ x: 400, y: 300 }} onPick={onPick} onClose={onClose} />);
  return { onPick, onClose };
}

describe("RadialMenu", () => {
  it("shows six petals, with Frame disabled, and focuses the first", () => {
    renderMenu();
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual([
      "Image tile",
      "Thought tile",
      "Mood tile",
      "Deck tile",
      "Comment",
      "Frame",
    ]);
    expect(screen.getByRole("menuitem", { name: "Comment" })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: "Frame" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Frame" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Image tile" })).toHaveFocus();
  });

  it("picks a kind on click", async () => {
    const { onPick } = renderMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Mood tile" }));
    expect(onPick).toHaveBeenCalledWith("mood");
  });

  it("moves between enabled petals with the arrow keys, wrapping round", async () => {
    const { onPick } = renderMenu();
    // Frame is disabled, so the last enabled petal is Comment.
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Comment" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("menuitem", { name: "Image tile" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Comment" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenLastCalledWith("comment");
    await userEvent.keyboard("{Home}{ArrowDown}{Enter}");
    expect(onPick).toHaveBeenLastCalledWith("thought");
  });

  it("closes on Esc, Tab, a click outside or another right-click", async () => {
    const { onClose } = renderMenu();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Tab}");
    const backdrop = screen.getByRole("menu").parentElement!;
    await userEvent.pointer({ keys: "[MouseLeft>]", target: backdrop });
    fireEvent.contextMenu(backdrop);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("returns focus to where it was when it closes", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(
      <RadialMenu at={{ x: 0, y: 0 }} onPick={vi.fn()} onClose={vi.fn()} />,
    );
    expect(opener).not.toHaveFocus();
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});
