/*
 * r2-upload-url: hands a signed-in user a short-lived URL to PUT one image
 * straight into Cloudflare R2. The R2 keys never reach the browser.
 *
 * Request:  POST { kind: 'avatar' | 'recipe' | 'step', contentType: 'image/webp' | 'image/jpeg', bytes: number }
 * Response: { uploadUrl, publicUrl, key, expiresIn }
 */
import { withSupabase } from 'npm:@supabase/server@1'
import { AwsClient } from 'npm:aws4fetch@1'

const KINDS = { avatar: 'avatars', recipe: 'recipes', step: 'steps' } as const
type Kind = keyof typeof KINDS

const CONTENT_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const MAX_BYTES = 3 * 1024 * 1024
const EXPIRES_IN = 300 // seconds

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
// Accepts the bare account id or the S3 endpoint copied from Cloudflare (https://<id>.r2.cloudflarestorage.com)
const ACCOUNT_ID = env('R2_ACCOUNT_ID')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\.r2\.cloudflarestorage\.com.*$/, '')
const BUCKET_URL = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${env('R2_BUCKET').trim()}`
const PUBLIC_URL = env('R2_PUBLIC_URL').replace(/\/$/, '')
const json = (body: unknown, status = 200) => Response.json(body, { status })

export default {
  // CORS and the user JWT check are handled by withSupabase
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

    const userId = ctx.userClaims?.id
    if (!userId) return json({ error: 'unauthorized' }, 401)

    let input: { kind?: string; contentType?: string; bytes?: number }
    try {
      input = await req.json()
    } catch {
      return json({ error: 'invalid_json' }, 400)
    }

    const kind = input.kind as Kind
    const ext = CONTENT_TYPES[input.contentType ?? '']
    const bytes = Number(input.bytes)
    if (!(kind in KINDS)) return json({ error: 'invalid_kind' }, 400)
    if (!ext) return json({ error: 'invalid_content_type' }, 400)
    if (!Number.isInteger(bytes) || bytes <= 0 || bytes > MAX_BYTES) return json({ error: 'invalid_size' }, 400)

    const key = `${KINDS[kind]}/${userId}/${crypto.randomUUID()}.${ext}`

    // Recorded before the upload so account deletion can find every object
    const { error } = await ctx.supabaseAdmin.from('media').insert({
      owner_id: userId,
      object_key: key,
      kind,
      content_type: input.contentType,
      bytes,
    })
    if (error) {
      console.error('media insert failed', error)
      return json({ error: 'server_error' }, 500)
    }

    const url = new URL(`${BUCKET_URL}/${key}`)
    url.searchParams.set('X-Amz-Expires', String(EXPIRES_IN))
    const signed = await r2.sign(new Request(url, { method: 'PUT', headers: { 'Content-Type': input.contentType! } }), {
      aws: { signQuery: true },
    })

    return json({ uploadUrl: signed.url, publicUrl: `${PUBLIC_URL}/${key}`, key, expiresIn: EXPIRES_IN })
  }),
}
