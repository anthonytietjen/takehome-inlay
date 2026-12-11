/**
 * The caller's IP for rate limiting. Behind Vercel's proxy, the client is the
 * first address in x-forwarded-for. Locally there is no proxy, so all requests share one key.
 */
export function getClientIp(forwardedFor: string | undefined): string {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first || "local";
}
