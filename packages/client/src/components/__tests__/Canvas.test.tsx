import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQuery } from "../../test/render";
import { InlayView } from "../InlayView";

// Keyboard flows on the canvas. Pointer work (drag, pan, ports) is covered in Playwright.

const tile = (name: string) => screen.getByRole("article", { name });
const toast = () => document.querySelector(".toast[role=status]");
const press = (el: Element, key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(el, { key, ...init });
const frames = () => act(() => new Promise((r) => requestAnimationFrame(() => r(null))));

async function open() {
  renderWithQuery(<InlayView inlayId="test" />);
  await screen.findByRole("heading", { name: "Test board" });
}

// A desktop-sized viewport, so the camera fits at the Interactive tier.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1400);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Canvas keyboard", () => {
  it("draws the seeded filament", async () => {
    await open();
    expect(screen.getByTestId("filament")).toHaveAttribute("data-from", "t-mood");
  });

  it("deletes a tile, undoes and redoes it", async () => {
    await open();
    tile("Beats").focus();
    press(tile("Beats"), "Delete");
    expect(screen.queryByRole("article", { name: "Beats" })).toBeNull();
    expect(toast()).toHaveTextContent("Deleted Beats");

    press(document.body, "z", { metaKey: true });
    expect(tile("Beats")).toBeInTheDocument();
    expect(toast()).toHaveTextContent("Restored Beats");
    await frames();
    expect(tile("Beats")).toHaveFocus();

    press(document.body, "z", { metaKey: true, shiftKey: true });
    expect(screen.queryByRole("article", { name: "Beats" })).toBeNull();
    press(document.body, "y", { ctrlKey: true });
    expect(toast()).toHaveTextContent("Deleted Beats");
  });

  it("deleting a tile hides its filament", async () => {
    await open();
    press(tile("Wide shot"), "Backspace");
    expect(screen.queryByTestId("filament")).toBeNull();
  });

  it("links with L, aiming with the arrows, and cuts a linked pair", async () => {
    await open();
    const beats = tile("Beats");
    beats.focus();
    press(beats, "l");
    expect(toast()).toHaveTextContent("Linking from Beats");
    expect(screen.getByTestId("filament-draft")).toBeInTheDocument();
    press(beats, "ArrowRight");
    expect(tile("Wide shot")).toHaveAttribute("data-link-target");
    press(beats, "Enter");
    expect(screen.getAllByTestId("filament")).toHaveLength(2);
    expect(toast()).toHaveTextContent("Linked: Beats → Wide shot");

    press(document.body, "z", { metaKey: true });
    expect(screen.getAllByTestId("filament")).toHaveLength(1);
    expect(toast()).toHaveTextContent("Unlinked Beats and Wide shot");
    press(document.body, "z", { metaKey: true, shiftKey: true });
    expect(toast()).toHaveTextContent("Linked: Beats → Wide shot");
  });

  it("cuts the seeded filament by linking the pair again, and Esc cancels", async () => {
    await open();
    const mood = tile("Mood");
    press(mood, "l");
    press(mood, "Escape");
    expect(screen.queryByTestId("filament-draft")).toBeNull();
    press(mood, "l");
    for (let i = 0; i < 4 && !tile("Wide shot").hasAttribute("data-link-target"); i++)
      press(mood, ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"][i]!);
    press(mood, "Enter");
    expect(screen.queryByTestId("filament")).toBeNull();
    expect(toast()).toHaveTextContent("Unlinked");
    press(document.body, "z", { metaKey: true });
    expect(screen.getByTestId("filament")).toBeInTheDocument();
  });

  it("moves a cluster with ⇧ + arrow, undoes it, and springs back from a blocked move", async () => {
    await open();
    const beats = tile("Beats");
    const left = () => parseFloat(beats.closest<HTMLElement>(".cluster")!.style.left);
    const before = left();
    press(beats, "ArrowLeft", { shiftKey: true });
    expect(left()).toBe(before - 30);
    expect(toast()).toHaveTextContent("Moved Cluster one");
    press(document.body, "z", { metaKey: true });
    expect(left()).toBe(before);
    expect(toast()).toHaveTextContent("Moved back Cluster one");

    // The floating plate sits to the right of the cluster: pushing it left lands on it.
    const plate = tile("Floating plate");
    for (let i = 0; i < 40 && !toast()?.textContent?.includes("No room"); i++)
      press(plate, "ArrowLeft", { shiftKey: true });
    expect(toast()).toHaveTextContent("No room there");
  });
});
