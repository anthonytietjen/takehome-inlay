export const DEFAULT_CORS_ORIGINS = ["http://localhost:5173"];

/**
 * Turns the CORS_ORIGINS env var ("https://a.com, https://b.com") into a list of origins.
 * Falls back to the local Vite client when the variable is unset or empty.
 */
export function parseCorsOrigins(value: string | undefined): string[] {
  const origins = (value ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return origins.length > 0 ? origins : DEFAULT_CORS_ORIGINS;
}
