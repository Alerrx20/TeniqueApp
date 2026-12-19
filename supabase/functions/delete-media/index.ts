/*
 * delete-media: removes photos that are no longer used from Cloudflare R2 and from the media table.
 * The app calls it after replacing or removing a photo (profile, recipes).
 *
 * Request:  POST { urls: string[] }   // public URLs, as returned by r2-upload-url
 * Response: { deleted: number }
 *
 * Safe to call with any URL: it only deletes files the signed-in user uploaded,
 * and only when no profile, recipe or step still shows them.
 *
 * Secrets: R2_* (as r2-upload-url)
 */
import { withSupabase } from 'npm:@supabase/server@1'
import { AwsClient } from 'npm:aws4fetch@1'

const MAX_URLS = 50

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing secret ${name}`)
  return value
}

const r2 = new AwsClient({
  accessKeyId: env('R2_ACCESS_KEY_ID'),
  secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
  service: 's3',
  region: 'auto',
})
const ACCOUNT_ID = env('R2_ACCOUNT_ID')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\.r2\.cloudflarestorage\.com.*$/, '')
const BUCKET_URL = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${env('R2_BUCKET').trim()}`
const PUBLIC_URL = env('R2_PUBLIC_URL').replace(/\/$/, '')

const json = (body: unknown, status = 200) => Response.json(body, { status })

// deno-lint-ignore no-explicit-any
async function deleteUnused(db: any, url: string, userId: string): Promise<boolean> {
  if (!url.startsWith(`${PUBLIC_URL}/`)) return false // e.g. a Google profile picture
  const key = url.slice(PUBLIC_URL.length + 1)

  const [media, profiles, recipes, steps] = await Promise.all([
    db.from('media').select('id').eq('object_key', key).eq('owner_id', userId).maybeSingle(),
    db.from('profiles').select('id').eq('avatar_url', url).limit(1),
    db.from('recipes').select('id').eq('photo_url', url).limit(1),
    db.from('recipe_steps').select('recipe_id').eq('photo_url', url).limit(1),
  ])
  const error = media.error ?? profiles.error ?? recipes.error ?? steps.error
  if (error) throw new Error(error.message)
  if (!media.data || profiles.data.length || recipes.data.length || steps.data.length) return false

  const res = await r2.fetch(`${BUCKET_URL}/${key}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(`R2 ${res.status}: ${await res.text()}`)
  const { error: rowError } = await db.from('media').delete().eq('id', media.data.id)
  if (rowError) throw new Error(rowError.message)
  return true
}

export default {
  // CORS and the user JWT check are handled by withSupabase
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

    const userId = ctx.userClaims?.id
    if (!userId) return json({ error: 'unauthorized' }, 401)

    let input: { urls?: unknown }
    try {
      input = await req.json()
    } catch {
      return json({ error: 'invalid_json' }, 400)
    }
    if (!Array.isArray(input?.urls) || input.urls.length > MAX_URLS) return json({ error: 'invalid_urls' }, 400)

    let deleted = 0
    let failed = false
    for (const url of new Set(input.urls.filter((u): u is string => typeof u === 'string'))) {
      try {
        if (await deleteUnused(ctx.supabaseAdmin, url, userId)) deleted++
      } catch (err) {
        console.error('media not deleted', url, err)
        failed = true
      }
    }
    return failed ? json({ error: 'server_error', deleted }, 500) : json({ deleted })
  }),
}
