/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase publishable key (sb_publishable_…), safe to ship to the browser */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** Comma separated emails that see the catalogue tools (e.g. AI photos). Only hides UI: the server checks ADMIN_EMAILS */
  readonly VITE_ADMIN_EMAILS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
