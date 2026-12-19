/*
 * recipe-photo: makes a photo of a dish with AI. Uses FLUX on Cloudflare Workers AI (free daily allowance)
 * when CLOUDFLARE_AI_TOKEN is set, and a Gemini image model (paid) otherwise. The keys never reach the browser.
 *
 * The models return heavy files, so the browser gets the raw image, compresses it to WebP and uploads it
 * through r2-upload-url like any other photo. Three calls (POST, signed-in user):
 *   { title, description?, ingredients?: string[] }  -> { image, mimeType, remaining } for a recipe being written
 *   { recipeId }                                     -> the same for a saved recipe: the user's own,
 *                                                      or catalogue recipes for admins
 *   { recipeId, photoUrl }                           -> { publicUrl }: puts the uploaded photo on that recipe
 *                                                      and deletes the one it replaces
 *
 * Errors:   { error: 'daily_limit' } 429 · { error: 'busy' } 503 · { error: 'no_quota' } 503 · { error: 'forbidden' } 403
 *           { error: 'not_found' } 404 · { error: 'invalid_photo' } 400 · { error: 'server_error' } 500 · 400 for bad input
 *
 * Secrets: R2_* (as r2-upload-url; Workers AI runs in the same account),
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

const ACCOUNT_ID = env('R2_ACCOUNT_ID')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\.r2\.cloudflarestorage\.com.*$/, '')
const PUBLIC_URL = env('R2_PUBLIC_URL').replace(/\/$/, '')
const BUCKET_URL = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${env('R2_BUCKET').trim()}`
const r2 = new AwsClient({
  accessKeyId: env('R2_ACCESS_KEY_ID'),
  secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
  service: 's3',
  region: 'auto',
})

/** R2 key of one of our public URLs, or '' for anything else */
const keyOf = (url: string) => (url.startsWith(`${PUBLIC_URL}/`) ? url.slice(PUBLIC_URL.length + 1) : '')

const CLOUDFLARE_TOKEN = Deno.env.get('CLOUDFLARE_AI_TOKEN')?.trim()
const FLUX_URL = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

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
  base64: string
  mimeType: string
}

/** Workers AI does not say which format it returns, so look at the first bytes */
function sniffType(base64: string): string {
  const b = Uint8Array.from(atob(base64.slice(0, 24)), (c) => c.charCodeAt(0))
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
  return { base64: image, mimeType: sniffType(image) }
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
  return { base64: part.inlineData.data, mimeType }
}

const makeImage = (d: Dish) => (CLOUDFLARE_TOKEN ? fluxImage(d) : geminiImage(d))

/**
 * Deletes a replaced photo from R2 and from media. photo_url can be written by users, so it only
 * touches files this user uploaded, and only when no recipe or step still shows them.
 */
// deno-lint-ignore no-explicit-any
async function deletePhoto(db: any, url: string, userId: string) {
  const key = keyOf(url)
  if (!key) return
  const [media, recipes, steps] = await Promise.all([
    db.from('media').select('id').eq('object_key', key).eq('owner_id', userId).eq('kind', 'recipe').maybeSingle(),
    db.from('recipes').select('id').eq('photo_url', url).limit(1),
    db.from('recipe_steps').select('recipe_id').eq('photo_url', url).limit(1),
  ])
  const error = media.error ?? recipes.error ?? steps.error
  if (error) throw new Error(error.message)
  if (!media.data || recipes.data.length || steps.data.length) return

  const res = await r2.fetch(`${BUCKET_URL}/${key}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(`R2 ${res.status}: ${await res.text()}`)
  const { error: rowError } = await db.from('media').delete().eq('id', media.data.id)
  if (rowError) throw new Error(rowError.message)
}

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
        .select('author_id, official, title, description, photo_url, recipe_ingredients(name, position)')
        .eq('id', recipeId)
        .maybeSingle()
      if (error) {
        console.error('recipe read failed', error)
        return json({ error: 'server_error' }, 500)
      }
      if (!recipe) return json({ error: 'not_found' }, 404)
      const allowed = recipe.author_id ? recipe.author_id === userId : isAdmin
      if (!allowed) return json({ error: 'forbidden' }, 403)

      // Second step: the browser has uploaded the compressed photo. Only files this user uploaded to our R2
      if (input.photoUrl !== undefined) {
        const photoUrl = str(input.photoUrl, 500)
        const key = keyOf(photoUrl)
        const { data: media, error: mediaError } = await db
          .from('media')
          .select('id')
          .eq('object_key', key)
          .eq('owner_id', userId)
          .eq('kind', 'recipe')
          .maybeSingle()
        if (mediaError) {
          console.error('media read failed', mediaError)
          return json({ error: 'server_error' }, 500)
        }
        if (!media) return json({ error: 'invalid_photo' }, 400)
        const { error: updateError } = await db
          .from('recipes')
          .update({ photo_url: photoUrl, ai_generated: true })
          .eq('id', recipeId)
        if (updateError) {
          console.error('recipe update failed', updateError)
          return json({ error: 'server_error' }, 500)
        }
        if (recipe.photo_url && recipe.photo_url !== photoUrl) {
          // The new photo is already in place: a failed clean-up only leaves a spare file behind
          await deletePhoto(db, recipe.photo_url, userId).catch((err) => console.error('old photo not deleted', err))
        }
        return json({ publicUrl: photoUrl })
      }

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
      if (!IMAGE_TYPES.includes(image.mimeType)) throw new Error(`Unexpected image type ${image.mimeType}`)
      return json({ image: image.base64, mimeType: image.mimeType, remaining })
    } catch (err) {
      console.error('photo failed', err)
      await refund()
      if (err instanceof NoQuota) return json({ error: 'no_quota' }, 503)
      return err instanceof ModelBusy ? json({ error: 'busy' }, 503) : json({ error: 'server_error' }, 500)
    }
  }),
}
