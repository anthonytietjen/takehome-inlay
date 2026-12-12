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
  // Searches the fixture with the shared matcher, as the api does.
  http.get(searchUrl, ({ request }) => {
    const query = SearchQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json(searchInlay(query, testInlay.tiles, testInlay.clusters));
  }),
);
