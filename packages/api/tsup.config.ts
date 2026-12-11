import { defineConfig } from "tsup";

// Bundles the api into dist/ with @inlay/shared inlined, so the output runs with plain Node.
// server.js is the local Node entry; app.js is imported by the Vercel function in /api.
export default defineConfig({
  entry: ["src/server.ts", "src/app.ts"],
  format: ["esm"],
  target: "node26",
  clean: true,
  noExternal: ["@inlay/shared"],
});
