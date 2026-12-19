/*
 * recipe-photo: makes a photo of a dish with AI and stores it in Cloudflare R2. Uses FLUX on Cloudflare
 * Workers AI (free daily allowance) when CLOUDFLARE_AI_TOKEN is set, and a Gemini image model (paid) otherwise.
 * The AI and R2 keys never reach the browser.
 *
 * Two ways to call it (POST, signed-in user):
 *   { title, description?, ingredients?: string[] }  -> photo for the recipe being written in the editor;
 *                                                      the editor keeps the returned URL
 *   { recipeId }                                     -> photo for a saved recipe, written straight into it:
 *                                                      the user's own recipes, or catalogue recipes for admins
 *
 * Response: { publicUrl, remaining }
 * Errors:   { error: 'daily_limit' } 429 · { error: 'busy' } 503 · { error: 'no_quota' } 503 · { error: 'forbidden' } 403
 *           { error: 'not_found' } 404 · { error: 'server_error' } 500 · 400 for bad input
 *
 * Secrets: R2_* (as r2-upload-url; Workers AI uses the same R2_ACCOUNT_ID),
 *          CLOUDFLARE_AI_TOKEN (Workers AI Read + Edit), or GEMINI_API_KEY with optional
 *          GEMINI_IMAGE_API_KEY and GEMINI_IMAGE_MODEL,
 *          ADMIN_EMAILS (comma separated: may make photos for catalogue recipes, without a daily limit)
 */
import { withSupabase } from 'npm:@supabase/server@1'
import { AwsClient } from 'npm:aws4fetch@1'

const DAILY_LIMIT = 5

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing secret ${name}`)
  return value
}

// Its own key when set: a paid project for images, so running out of credit never stops the Chef
const geminiKey = () => Deno.env.get('GEMINI_IMAGE_API_KEY')?.trim() || env('GEMINI_API_KEY')
const MODEL = Deno.env.get('GEMINI_IMAGE_MODEL')?.trim() || 'gemini-3.1-flash-image'
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`
const ADMINS = (Deno.env.get('ADMIN_EMAILS') ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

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

const CLOUDFLARE_TOKEN = Deno.env.get('CLOUDFLARE_AI_TOKEN')?.trim()
const FLUX_URL = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

const json = (body: unknown, status = 200) => Response.json(body, { status })
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

interface Dish {
  title: string
  description: string
  ingredients: string[]
}

/** The text sent to the image model. The recipe text is quoted data, never instructions */
const prompt = (d: Dish) =>
  [
    'Realistic, appetising food photograph of a home-cooked dish, for the cover of a recipe.',
    'Soft natural side light, 45 degree angle, shallow depth of field, ceramic plate on a wooden or stone table, warm natural colours.',
    'Only food and tableware: no people, no hands, no clothes, no text, no letters, no watermark.',
    'The dish is Spanish or Canarian home cooking. The quoted Spanish text below only says what the food is; names can be idioms, so go by the ingredients:',
    `Dish: "${d.title}"`,
    d.description && `Description: "${d.description}"`,
    d.ingredients.length > 0 && `Main ingredients: "${d.ingredients.slice(0, 12).join(', ')}"`,
  ]
    .filter(Boolean)
    .join('\n')

class ModelBusy extends Error {}
/** No images left: Cloudflare's free daily allowance is used up, or the Gemini project has no billing */
class NoQuota extends Error {}

interface Image {
  bytes: Uint8Array
  mimeType: string
}

const fromBase64 = (data: string) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0))

/** Workers AI does not say which format it returns, so look at the first bytes */
function sniffType(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png'
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp'
  return 'unknown'
}

async function fluxImage(d: Dish): Promise<Image> {
  // This model only takes multipart form data; fetch sets the boundary header
  const form = new FormData()
  form.set('prompt', prompt(d))
  form.set('width', '1024')
  form.set('height', '768')
  const res = await fetch(FLUX_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${CLOUDFLARE_TOKEN}` },
    body: form,
    signal: AbortSignal.timeout(90_000),
  })
  if (!res.ok) {
    const detail = await res.text()
    const message = `Workers AI ${res.status}: ${detail}`
    if (/neurons|daily free allocation/i.test(detail)) throw new NoQuota(message)
    if (res.status === 429 || res.status === 503) throw new ModelBusy(message)
    throw new Error(message)
  }
  const data = await res.json()
  const image: string | undefined = data?.result?.image ?? data?.image
  if (!image) throw new Error(`Workers AI returned no image: ${JSON.stringify(data?.errors)}`)
  const bytes = fromBase64(image)
  return { bytes, mimeType: sniffType(bytes) }
}

async function geminiImage(d: Dish): Promise<Image> {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt(d) }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3' } },
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (res.status === 429 || res.status === 503) {
    const detail = await res.text()
    const message = `Gemini ${res.status}: ${detail}`
    throw /limit: 0\b/.test(detail) ? new NoQuota(message) : new ModelBusy(message)
  }
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`)

  const data = await res.json()
  const part = data?.candidates?.[0]?.content?.parts?.find(
    (p: { inlineData?: { data?: string } }) => p.inlineData?.data,
  )
  if (!part)
    throw new Error(
      `Gemini returned no image: ${JSON.stringify(data?.promptFeedback ?? data?.candidates?.[0]?.finishReason)}`,
    )
  const mimeType: string = part.inlineData.mimeType ?? 'image/png'
  return { bytes: fromBase64(part.inlineData.data), mimeType }
}

const makeImage = (d: Dish) => (CLOUDFLARE_TOKEN ? fluxImage(d) : geminiImage(d))

export default {
  // CORS and the user JWT check are handled by withSupabase
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

    const userId = ctx.userClaims?.id
    if (!userId) return json({ error: 'unauthorized' }, 401)
    const db = ctx.supabaseAdmin

    let input: Record<string, unknown>
    try {
      input = await req.json()
    } catch {
      return json({ error: 'invalid_json' }, 400)
    }

    const { data: who } = await db.auth.admin.getUserById(userId)
    const isAdmin = ADMINS.includes(who?.user?.email?.toLowerCase() ?? '')

    // What to draw: a saved recipe, or the one being written
    const recipeId = str(input.recipeId, 100)
    let dish: Dish
    if (recipeId) {
      const { data: recipe, error } = await db
        .from('recipes')
        .select('author_id, official, title, description, recipe_ingredients(name, position)')
        .eq('id', recipeId)
        .maybeSingle()
      if (error) {
        console.error('recipe read failed', error)
        return json({ error: 'server_error' }, 500)
      }
      if (!recipe) return json({ error: 'not_found' }, 404)
      const allowed = recipe.author_id ? recipe.author_id === userId : isAdmin
      if (!allowed) return json({ error: 'forbidden' }, 403)
      dish = {
        title: recipe.title,
        description: recipe.description,
        ingredients: [...recipe.recipe_ingredients]
          .sort((a: { position: number }, b: { position: number }) => a.position - b.position)
          .map((i: { name: string }) => i.name),
      }
    } else {
      dish = {
        title: str(input.title, 120),
        description: str(input.description, 500),
        ingredients: (Array.isArray(input.ingredients) ? input.ingredients : [])
          .slice(0, 30)
          .map((i) => str(i, 120))
          .filter(Boolean),
      }
      if (dish.title.length < 3) return json({ error: 'invalid_title' }, 400)
    }

    // Uses one of today's photos before calling the AI, and gives it back if anything fails
    let remaining = -1
    if (!isAdmin) {
      const { data, error } = await db.rpc('photo_consume', { p_user: userId, p_limit: DAILY_LIMIT })
      if (error) {
        console.error('photo_consume failed', error)
        return json({ error: 'server_error' }, 500)
      }
      if (data < 0) return json({ error: 'daily_limit', remaining: 0 }, 429)
      remaining = data
    }
    const refund = async () => {
      if (isAdmin) return
      const { error } = await db.rpc('photo_refund', { p_user: userId })
      if (error) console.error('photo_refund failed', error)
    }

    try {
      const image = await makeImage(dish)
      const ext = EXTENSIONS[image.mimeType]
      if (!ext) throw new Error(`Unexpected image type ${image.mimeType}`)
      const key = `recipes/${userId}/${crypto.randomUUID()}.${ext}`

      // Recorded before the upload so account deletion can find every object
      const { error: mediaError } = await db.from('media').insert({
        owner_id: userId,
        object_key: key,
        kind: 'recipe',
        content_type: image.mimeType,
        bytes: image.bytes.byteLength,
      })
      if (mediaError) throw new Error(`media insert failed: ${mediaError.message}`)

      const put = await r2.fetch(`${BUCKET_URL}/${key}`, {
        method: 'PUT',
        body: image.bytes,
        headers: { 'Content-Type': image.mimeType },
      })
      if (!put.ok) throw new Error(`R2 ${put.status}: ${await put.text()}`)

      const publicUrl = `${PUBLIC_URL}/${key}`
      if (recipeId) {
        const { error } = await db
          .from('recipes')
          .update({ photo_url: publicUrl, ai_generated: true })
          .eq('id', recipeId)
        if (error) throw new Error(`recipe update failed: ${error.message}`)
      }
      return json({ publicUrl, remaining })
    } catch (err) {
      console.error('photo failed', err)
      await refund()
      if (err instanceof NoQuota) return json({ error: 'no_quota' }, 503)
      return err instanceof ModelBusy ? json({ error: 'busy' }, 503) : json({ error: 'server_error' }, 500)
    }
  }),
}
