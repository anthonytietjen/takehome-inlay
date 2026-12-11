/**
 * The shared contract uses Express-style paths ("/api/inlays/:id");
 * OpenAPI route definitions use braces ("/api/inlays/{id}").
 */
export function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}
