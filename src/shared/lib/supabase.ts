import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/**
 * Supabase client, or null when the keys are not configured (.env.local).
 * Without keys the app keeps working in guest mode, with everything stored on the device.
 */
export const supabase: SupabaseClient<Database> | null =
  url && key
    ? createClient<Database>(url, key, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null

export const isBackendEnabled = supabase !== null

/** Absolute URL inside the app, used for email links and OAuth redirects */
export const appUrl = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`, location.origin).href
