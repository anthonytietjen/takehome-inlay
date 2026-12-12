import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { testInlay } from "../../test/fixtures";
import { Omnibar } from "../Omnibar";

function renderOmnibar() {
  const props = { onChoose: vi.fn(), onPreview: vi.fn(), onClose: vi.fn() };
  render(<Omnibar tiles={testInlay.tiles} clusters={testInlay.clusters} {...props} />);
  return props;
}

describe("Omnibar", () => {
  it("focuses the search, with a hint before anything is typed", () => {
    renderOmnibar();
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(screen.getByText(/Type to search/)).toBeInTheDocument();
  });

  it("groups and counts results, and marks the match", async () => {
    renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "wide");
    expect(screen.getByText("1 result · 1 cluster")).toBeInTheDocument();
    const inlays = screen.getByRole("group", { name: "Inlays" });
    expect(within(inlays).getByRole("option")).toHaveTextContent("Wide shot");
    expect(within(inlays).getByText("Wide", { selector: "mark" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Clusters" })).getByRole("option"),
    ).toHaveTextContent(/Cluster one.*4 inlays.*Frame cluster/);
  });

  it("moves with the arrows, previews tiles and chooses with Enter", async () => {
    const { onChoose, onPreview } = renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "wide{ArrowDown}");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    expect(onPreview).toHaveBeenLastCalledWith("t-image");
    await userEvent.keyboard("{ArrowDown}");
    expect(onPreview).toHaveBeenLastCalledWith(null);
    await userEvent.keyboard("{Enter}");
    expect(onChoose).toHaveBeenCalledWith({ cluster: testInlay.clusters[0] });
  });

  it("chooses the first result on Enter, and a clicked one", async () => {
    const { onChoose } = renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "wide{Enter}");
    expect(onChoose).toHaveBeenLastCalledWith({ tile: testInlay.tiles[1] });
    await userEvent.click(screen.getAllByRole("option")[1]!);
    expect(onChoose).toHaveBeenLastCalledWith({ cluster: testInlay.clusters[0] });
  });

  it("says when nothing matches, and closes on Esc", async () => {
    const { onClose } = renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "zzz");
    expect(screen.getByText("No matches for “zzz”")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
