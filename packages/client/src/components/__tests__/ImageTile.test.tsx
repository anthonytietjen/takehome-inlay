import type { GenerationJob, Tile } from "@inlay/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { buildUrl, API_BASE_URL } from "../../utils/apiClient";
import { testInlay } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { server } from "../../test/server";
import { ImageTile } from "../ImageTile";

type ImageTileData = Extract<Tile, { kind: "image" }>;
const tile = (id: string) => testInlay.tiles.find((t) => t.id === id) as ImageTileData;

const generateUrl = buildUrl(API_BASE_URL, "/api/tiles/:id/generate");
const jobUrl = buildUrl(API_BASE_URL, "/api/jobs/:id");

const job = (patch: Partial<GenerationJob>): GenerationJob => ({
  id: "job-1",
  tileId: "t-image",
  status: "queued",
  progress: 0,
  ...patch,
});

/** Serves the POST, then each GET from `polls` in turn (the last one repeats). */
function mockJob(polls: GenerationJob[], onPost?: (body: unknown) => void) {
  let i = 0;
  server.use(
    http.post(generateUrl, async ({ request }) => {
      onPost?.(await request.json());
      return HttpResponse.json(job({ id: polls[0]!.id }), { status: 202 });
    }),
    http.get(jobUrl, () => HttpResponse.json(polls[Math.min(i++, polls.length - 1)])),
  );
}

describe("ImageTile", () => {
  it("shows the image plate with its title, status and Vary", () => {
    renderWithQuery(<ImageTile tile={tile("t-image")} />);
    expect(screen.getByRole("img", { name: "a wide shot" })).toHaveAttribute("src", "/shot.png");
    expect(screen.getByRole("heading", { name: "Wide shot" })).toBeInTheDocument();
    expect(screen.getByText("Refining")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vary" })).toBeInTheDocument();
  });

  it("offers Make it and shows the aspect ratio while there is no image yet", () => {
    renderWithQuery(<ImageTile tile={tile("t-floating")} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("1:1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Make it" })).toBeInTheDocument();
    expect(screen.getByText("Floating: not joined")).toBeInTheDocument();
  });

  it("follows a job through refining to resting with the new image", async () => {
    mockJob([
      job({ status: "refining", progress: 40 }),
      job({ status: "done", progress: 100, imageUrl: "/new.png" }),
    ]);
    renderWithQuery(<ImageTile tile={tile("t-image")} />);
    await userEvent.click(screen.getByRole("button", { name: "Vary" }));

    expect(await screen.findByText("Refining 40%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");

    expect(await screen.findByText("Resting", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByRole("img")).toHaveAttribute("src", "/new.png");
  });

  it("shows Needs You on failure, and Retry sends the failed job as retryOf", async () => {
    const bodies: unknown[] = [];
    mockJob(
      [job({ id: "job-f", status: "failed", progress: 60, error: "Generation timed out" })],
      (b) => bodies.push(b),
    );
    renderWithQuery(<ImageTile tile={tile("t-image")} />);
    await userEvent.click(screen.getByRole("button", { name: "Vary" }));

    expect(await screen.findByText("Needs you")).toHaveClass("tag-signal");
    expect(screen.getByText("Generation timed out")).toBeInTheDocument();
    expect(screen.getByText("Prompt & variation key kept")).toBeInTheDocument();

    mockJob([job({ id: "job-2", status: "done", progress: 100, imageUrl: "/new.png" })], (b) =>
      bodies.push(b),
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Resting", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(bodies).toEqual([{}, { retryOf: "job-f" }]);
  });

  it("shows the api's message when generation can't start", async () => {
    server.use(
      http.post(generateUrl, () =>
        HttpResponse.json(
          { error: { code: "RATE_LIMITED", message: "Too many requests. Try again in 42s." } },
          { status: 429 },
        ),
      ),
    );
    renderWithQuery(<ImageTile tile={tile("t-image")} />);
    await userEvent.click(screen.getByRole("button", { name: "Vary" }));

    expect(await screen.findByText("Too many requests. Try again in 42s.")).toBeInTheDocument();
    expect(screen.getByText("Needs you")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
