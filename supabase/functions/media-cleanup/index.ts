/*
 * media-cleanup: deletes the photos nobody uses from Cloudflare R2 and from the media table.
 * Called once a day by the database (cron job "media-cleanup"), never by the app.
 *
 * Request:  POST with the x-cleanup-secret header (made and kept by the database, in Vault)
 * Response: { deleted, failed }
 *
 * Secrets: R2_* (as r2-upload-url)
 */
import { withSupabase } from 'npm:@supabase/server@1'
import { AwsClient } from 'npm:aws4fetch@1'

/** Files per run; anything left waits for the next day */
const BATCH = 200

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

const json = (body: unknown, status = 200) => Response.json(body, { status })

export default {
  // No user behind this call: the shared secret is checked below
  fetch: withSupabase({ auth: 'none' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
    const db = ctx.supabaseAdmin

    const secret = req.headers.get('x-cleanup-secret')
    if (!secret) return json({ error: 'unauthorized' }, 401)
    const { data: valid, error: secretError } = await db.rpc('is_media_cleanup_secret', { p_secret: secret })
    if (secretError) {
      console.error('secret check failed', secretError)
      return json({ error: 'server_error' }, 500)
    }
    if (valid !== true) return json({ error: 'unauthorized' }, 401)

    const { data: files, error } = await db.rpc('unused_media', { p_limit: BATCH })
    if (error) {
      console.error('unused_media failed', error)
      return json({ error: 'server_error' }, 500)
    }

    let deleted = 0
    let failed = 0
    for (const file of files as { id: string; object_key: string }[]) {
      try {
        // The row goes last: if R2 fails, tomorrow's run tries again
        const res = await r2.fetch(`${BUCKET_URL}/${file.object_key}`, { method: 'DELETE' })
        if (!res.ok && res.status !== 404) throw new Error(`R2 ${res.status}: ${await res.text()}`)
        const { error: rowError } = await db.from('media').delete().eq('id', file.id)
        if (rowError) throw new Error(rowError.message)
        deleted++
      } catch (err) {
        failed++
        console.error('file not deleted', file.object_key, err)
      }
    }
    console.log(`media-cleanup: ${deleted} deleted, ${failed} failed`)
    return json({ deleted, failed })
  }),
}
