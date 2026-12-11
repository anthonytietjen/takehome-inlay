import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { LOG_LEVEL: "silent", MOCK_LATENCY_MS: "0", RATE_LIMIT_ENABLED: "false" },
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**"],
      exclude: ["src/**/__tests__/**", "src/server.ts"],
      thresholds: {
        "src/utils/**": { lines: 90, functions: 90, branches: 90, statements: 90 },
      },
    },
  },
});
