/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the api. Empty string means same origin (single Vercel project). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
