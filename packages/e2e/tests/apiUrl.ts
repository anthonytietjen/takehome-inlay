/**
 * Where E2E api tests send requests. Locally the api runs on its own port;
 * deployed, the client and api share one origin.
 */
export const apiUrl = process.env.E2E_BASE_URL ?? "http://localhost:3000";
