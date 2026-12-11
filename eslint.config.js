import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/node_modules",
    "**/dist",
    "**/coverage",
    "**/test-results",
    "**/playwright-report",
    ".local",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["packages/client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
  {
    files: ["packages/{api,e2e,shared}/**/*.ts", "*.js", "api/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  // Last, so Prettier owns formatting and ESLint only checks code quality.
  prettier,
]);
