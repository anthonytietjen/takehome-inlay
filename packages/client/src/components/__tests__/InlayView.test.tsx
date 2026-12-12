import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { testInlay } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { inlayUrl, server } from "../../test/server";
import { InlayView } from "../InlayView";

describe("InlayView", () => {
  it("shows a loading state, then the inlay", async () => {
    renderWithQuery(<InlayView inlayId="test" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading inlay");
    expect(screen.getByTestId("canvas-skeleton")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Test board" })).toBeInTheDocument();
    expect(screen.getByTestId("cluster-label")).toHaveTextContent("4 tiles");
  });

  it("puts cluster tiles in their cluster and floating tiles outside it", async () => {
    renderWithQuery(<InlayView inlayId="test" />);
    const cluster = await screen.findByRole("group", { name: "Cluster one" });
    expect(within(cluster).getAllByRole("article")).toHaveLength(4);
    expect(within(cluster).queryByRole("article", { name: "Floating plate" })).toBeNull();
    expect(screen.getByRole("article", { name: "Floating plate" })).toBeInTheDocument();
  });

  it("shows the api error with its request id, and retries", async () => {
    let fail = true;
    server.use(
      http.get(inlayUrl, () =>
        fail
          ? HttpResponse.json(
              { error: { code: "RATE_LIMITED", message: "Too many requests", requestId: "r-9" } },
              { status: 429 },
            )
          : HttpResponse.json(testInlay),
      ),
    );
    renderWithQuery(<InlayView inlayId="test" />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Too many requests");
    expect(alert).toHaveTextContent("Request r-9");

    fail = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "Test board" })).toBeInTheDocument();
  });

  it("shows an empty state for an inlay without tiles", async () => {
    server.use(http.get(inlayUrl, () => HttpResponse.json({ ...testInlay, tiles: [] })));
    renderWithQuery(<InlayView inlayId="test" />);
    expect(
      await screen.findByRole("heading", { name: "Lay your first inlay" }),
    ).toBeInTheDocument();
  });

  it("shows a not-found state with a way back", async () => {
    server.use(
      http.get(inlayUrl, () =>
        HttpResponse.json({ error: { code: "NOT_FOUND", message: "No inlay" } }, { status: 404 }),
      ),
    );
    renderWithQuery(<InlayView inlayId="nope" />);
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { name: "Inlay not found" })).toBeInTheDocument();
    expect(within(alert).getByRole("link", { name: "Open the Descent inlay" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
