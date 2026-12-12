import { searchInlay, SearchQuerySchema } from "@inlay/shared";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { API_BASE_URL, buildUrl } from "../utils/apiClient";
import { testInlay } from "./fixtures";

export const healthUrl = buildUrl(API_BASE_URL, "/api/health");
export const inlayUrl = buildUrl(API_BASE_URL, "/api/inlays/:id");
export const searchUrl = buildUrl(API_BASE_URL, "/api/inlays/:id/search");

/** Default handlers: a healthy api. Tests override them with server.use(). */
export const server = setupServer(
  http.get(healthUrl, () =>
    HttpResponse.json({
      status: "ok",
      message: "Hello from the Inlay api",
      time: "2026-12-11T09:00:00.000Z",
    }),
  ),
  http.get(inlayUrl, () => HttpResponse.json(testInlay)),
  // Edits: the api checks and stamps them, and stores nothing.
  http.patch(buildUrl(API_BASE_URL, "/api/tiles/:id"), async ({ params, request }) =>
    HttpResponse.json({
      id: params.id,
      ...((await request.json()) as object),
      updatedAt: "2026-12-12T09:00:00.000Z",
    }),
  ),
  ...["/api/tiles/:id", "/api/links/:id", "/api/comments/:id"].map((path) =>
    http.delete(buildUrl(API_BASE_URL, path), () => new HttpResponse(null, { status: 204 })),
  ),
  http.post(
    buildUrl(API_BASE_URL, "/api/tiles/:id/restore"),
    () => new HttpResponse(null, { status: 204 }),
  ),
  ...["/api/inlays/:id/links", "/api/inlays/:id/comments", "/api/comments/:id/messages"].map(
    (path) =>
      http.post(buildUrl(API_BASE_URL, path), async ({ request }) =>
        HttpResponse.json(await request.json(), { status: 201 }),
      ),
  ),
  http.patch(buildUrl(API_BASE_URL, "/api/comments/:id"), async ({ params, request }) =>
    HttpResponse.json({
      id: params.id,
      ...((await request.json()) as object),
      updatedAt: "2026-12-12T09:00:00.000Z",
    }),
  ),
  // Searches the fixture with the shared matcher, as the api does.
  http.get(searchUrl, ({ request }) => {
    const query = SearchQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json(searchInlay(query, testInlay.tiles, testInlay.clusters));
  }),
);
