import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { API_BASE_URL, buildUrl } from "../utils/apiClient";

export const healthUrl = buildUrl(API_BASE_URL, "/api/health");

/** Default handlers: a healthy api. Tests override them with server.use(). */
export const server = setupServer(
  http.get(healthUrl, () =>
    HttpResponse.json({
      status: "ok",
      message: "Hello from the Inlay api",
      time: "2026-12-11T09:00:00.000Z",
    }),
  ),
);
