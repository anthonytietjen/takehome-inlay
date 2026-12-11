import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/__tests__/**", "src/test/**", "src/main.tsx", "src/vite-env.d.ts"],
      thresholds: {
        "src/utils/**": { lines: 90, functions: 90, branches: 90, statements: 90 },
        "src/components/**": { lines: 60, functions: 60 },
      },
    },
  },
});
