/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_APP_ROLE?: 'admin'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
