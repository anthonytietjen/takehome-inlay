import type { RequestIdVariables } from "hono/request-id";

/** Hono environment shared by the app and its routes. */
export type AppEnv = { Variables: RequestIdVariables };
