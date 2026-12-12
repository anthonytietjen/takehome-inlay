import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Tile } from "@inlay/shared";
import { http, HttpResponse } from "msw";
import { testInlay } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { searchUrl, server } from "../../test/server";
import { Omnibar } from "../Omnibar";

const stored = {
  inlayId: testInlay.inlay.id,
  storedTileIds: new Set(testInlay.tiles.map((t) => t.id)),
  storedClusterIds: new Set(testInlay.clusters.map((c) => c.id)),
};

function renderOmnibar(tiles: Tile[] = testInlay.tiles) {
  const props = { onChoose: vi.fn(), onPreview: vi.fn(), onClose: vi.fn() };
  renderWithQuery(<Omnibar {...stored} tiles={tiles} clusters={testInlay.clusters} {...props} />);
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
    expect(await screen.findByText("1 result · 1 cluster")).toBeInTheDocument();
    const inlays = screen.getByRole("group", { name: "Inlays" });
    expect(within(inlays).getByRole("option")).toHaveTextContent("Wide shot");
    expect(within(inlays).getByText("Wide", { selector: "mark" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Clusters" })).getByRole("option"),
    ).toHaveTextContent(/Cluster one.*4 inlays.*Frame cluster/);
  });

  it("moves with the arrows, previews tiles and chooses with Enter", async () => {
    const { onChoose, onPreview } = renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "wide");
    await screen.findByText("1 result · 1 cluster");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    expect(onPreview).toHaveBeenLastCalledWith("t-image");
    await userEvent.keyboard("{ArrowDown}");
    expect(onPreview).toHaveBeenLastCalledWith(null);
    await userEvent.keyboard("{Enter}");
    expect(onChoose).toHaveBeenCalledWith({ cluster: testInlay.clusters[0] });
  });

  it("chooses the first result on Enter, and a clicked one", async () => {
    const { onChoose } = renderOmnibar();
    // Enter before the api answers chooses the first result once it does.
    await userEvent.type(screen.getByRole("combobox"), "wide{Enter}");
    await vi.waitFor(() => expect(onChoose).toHaveBeenLastCalledWith({ tile: testInlay.tiles[1] }));
    await userEvent.click(screen.getAllByRole("option")[1]!);
    expect(onChoose).toHaveBeenLastCalledWith({ cluster: testInlay.clusters[0] });
  });

  it("says when nothing matches, and closes on Esc", async () => {
    const { onClose } = renderOmnibar();
    await userEvent.type(screen.getByRole("combobox"), "zzz");
    expect(await screen.findByText("No matches for “zzz”")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("merges tiles laid here with the api's results", async () => {
    const laid = { ...testInlay.tiles[1]!, id: "new-image-x", title: "Wide laid plate", y: -100 };
    renderOmnibar([...testInlay.tiles, laid] as Tile[]);
    await userEvent.type(screen.getByRole("combobox"), "wide");
    expect(await screen.findByText("2 results · 1 cluster")).toBeInTheDocument();
    const options = within(screen.getByRole("group", { name: "Inlays" })).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining("Wide laid plate"),
      expect.stringContaining("Wide shot"),
    ]);
  });

  it("leaves out stored tiles that are gone here", async () => {
    renderOmnibar(testInlay.tiles.filter((t) => t.id !== "t-image"));
    await userEvent.type(screen.getByRole("combobox"), "wide");
    expect(await screen.findByText("No matches for “wide”")).toBeInTheDocument();
  });

  it("says when the api search fails, and still searches laid tiles", async () => {
    server.use(
      http.get(searchUrl, () =>
        HttpResponse.json(
          { error: { code: "RATE_LIMITED", message: "Too many requests.", requestId: "r1" } },
          { status: 429 },
        ),
      ),
    );
    const laid = { ...testInlay.tiles[1]!, id: "new-image-x", title: "Wide laid plate" };
    renderOmnibar([...testInlay.tiles, laid] as Tile[]);
    await userEvent.type(screen.getByRole("combobox"), "wide");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't search the inlay. Too many requests. Showing tiles laid here only.",
    );
    expect(screen.getByText("1 result · 1 cluster")).toBeInTheDocument();
  });
});
