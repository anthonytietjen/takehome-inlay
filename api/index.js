// Vercel function for all /api/* requests (see the rewrite in vercel.json).
// Vercel runs the build first, so this imports the bundled api from packages/api/dist.
import { createApp } from "../packages/api/dist/app.js";

const app = createApp();
const handle = (request) => app.fetch(request);

export {
  handle as GET,
  handle as HEAD,
  handle as POST,
  handle as PATCH,
  handle as DELETE,
  handle as OPTIONS,
};
