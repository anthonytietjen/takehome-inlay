import { defineConfig } from "tsup";

// Bundles the api into dist/ with @inlay/shared inlined, so the output runs with plain Node.
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node26",
  clean: true,
  noExternal: ["@inlay/shared"],
});
