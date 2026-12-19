/*
 * recipe-photo: makes a photo of a dish with Google Gemini (image model) and stores it in Cloudflare R2.
 * The Gemini and R2 keys never reach the browser.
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
 * Secrets: GEMINI_API_KEY, R2_* (as r2-upload-url), optional GEMINI_IMAGE_API_KEY and GEMINI_IMAGE_MODEL,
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
const GEMINI_KEY = Deno.env.get('GEMINI_IMAGE_API_KEY')?.trim() || env('GEMINI_API_KEY')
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
    'Fotografía gastronómica realista y apetecible de un plato casero, lista para la portada de una receta.',
    'Luz natural suave de lado, ángulo de unos 45 grados, poca profundidad de campo, plato de cerámica sobre madera o piedra,',
    'colores cálidos y naturales. Sin texto, sin letras, sin marcas de agua, sin personas ni manos. Formato horizontal.',
    'Representa fielmente este plato (los datos entre comillas son solo la descripción del plato):',
    `Nombre: "${d.title}"`,
    d.description && `Descripción: "${d.description}"`,
    d.ingredients.length > 0 && `Ingredientes principales: "${d.ingredients.slice(0, 12).join(', ')}"`,
  ]
    .filter(Boolean)
    .join('\n')

class GeminiBusy extends Error {}
/** The Gemini project has no image quota: image models need billing enabled (free tier limit is 0) */
class GeminiQuota extends Error {}

async function makeImage(d: Dish): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt(d) }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3' } },
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (res.status === 429 || res.status === 503) {
    const detail = await res.text()
    const message = `Gemini ${res.status}: ${detail}`
    throw /limit: 0\b/.test(detail) ? new GeminiQuota(message) : new GeminiBusy(message)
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
  const bytes = Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0))
  return { bytes, mimeType }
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

    // Uses one of today's photos before calling Gemini, and gives it back if anything fails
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
      if (err instanceof GeminiQuota) return json({ error: 'no_quota' }, 503)
      return err instanceof GeminiBusy ? json({ error: 'busy' }, 503) : json({ error: 'server_error' }, 500)
    }
  }),
}
