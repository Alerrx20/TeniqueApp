import { supabase } from '../lib/supabase'

/**
 * Removes photos that were replaced (delete-media Edge Function). The server keeps any photo that is
 * still shown somewhere or belongs to someone else. Never throws: a spare file left behind is harmless.
 */
export async function deleteImages(urls: Iterable<string | null | undefined>): Promise<void> {
  const list = [...new Set(urls)].filter((u): u is string => Boolean(u))
  if (!supabase || !list.length) return
  const { error } = await supabase.functions.invoke('delete-media', { body: { urls: list } })
  if (error) console.error('[media] clean-up failed', error)
}
