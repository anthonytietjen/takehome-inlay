import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { config } from "./config";
import { logger } from "./logger";

// Local Node entry point. Deployments reuse createApp() with their own adapter.
serve({ fetch: createApp().fetch, port: config.port }, (info) => {
  logger.info(`Inlay api on http://localhost:${info.port} (docs at /api/docs)`);
});
