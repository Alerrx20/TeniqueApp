/*
 * chef-chat: answers the Chef IA chat with Google Gemini. The Gemini key never reaches the browser.
 *
 * Request:  POST {
 *   messages: { from: 'user' | 'chef', text: string }[]   // the conversation, last one from the user
 *   profile: { allergies: Allergen[], diets: Diet[] }
 *   catalogue: { id, title, region, category, minutes, diets, allergens }[]   // recipes the chef may suggest
 *   recipe?: { id, title, allergens, ingredients: string[], steps: string[] }  // "Adaptar con el chef"
 * }
 * Response: { reply: string, recipeIds: string[], remaining: number }
 * Errors:   { error: 'daily_limit' } 429 · { error: 'busy' } 503 · { error: 'server_error' } 500 · 400 for bad input
 */
import { withSupabase } from 'npm:@supabase/server@1'

const DAILY_LIMIT = 10
const MAX_HISTORY = 12
const MAX_TEXT = 1000
const MAX_CATALOGUE = 80

const ALLERGENS: Record<string, string> = {
  gluten: 'gluten',
  crustaceans: 'crustáceos',
  egg: 'huevo',
  fish: 'pescado',
  peanut: 'cacahuete',
  soy: 'soja',
  dairy: 'lácteos',
  'tree-nuts': 'frutos de cáscara',
  celery: 'apio',
  mustard: 'mostaza',
  sesame: 'sésamo',
  sulphites: 'sulfitos',
  lupin: 'altramuces',
  molluscs: 'moluscos',
}
const DIETS: Record<string, string> = {
  vegan: 'vegana',
  vegetarian: 'vegetariana',
  'gluten-free': 'sin gluten',
  'lactose-free': 'sin lactosa',
}

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing secret ${name}`)
  return value
}
const GEMINI_KEY = env('GEMINI_API_KEY')
const MODEL = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-3.1-flash-lite'
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`

const json = (body: unknown, status = 200) => Response.json(body, { status })

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const strList = (v: unknown, max: number, maxItems: number) =>
  Array.isArray(v)
    ? v
        .slice(0, maxItems)
        .map((x) => str(x, max))
        .filter(Boolean)
    : []
/** Keeps only known values, so nothing else reaches the prompt */
const known = (v: unknown, table: Record<string, string>) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x in table))] : []

interface ChatMessage {
  from: 'user' | 'chef'
  text: string
}

function readMessages(v: unknown): ChatMessage[] {
  if (!Array.isArray(v)) return []
  return v
    .slice(-MAX_HISTORY)
    .map((m) => ({ from: m?.from === 'chef' ? 'chef' : 'user', text: str(m?.text, MAX_TEXT) }) as ChatMessage)
    .filter((m) => m.text)
}

function systemPrompt(input: { allergies: string[]; diets: string[]; catalogue: string; recipe: string }) {
  const allergies = input.allergies.map((a) => ALLERGENS[a]).join(', ')
  const diets = input.diets.map((d) => DIETS[d]).join(', ')
  return `Eres el Chef IA de Tenique, una app de recetas con raíces canarias. Hablas en español de España, con tono cercano y práctico.

Perfil del usuario:
- Alergias e intolerancias: ${allergies || 'ninguna indicada'}
- Dieta: ${diets || 'sin restricciones'}

Reglas:
1. Nunca propongas ingredientes, recetas ni pasos que contengan ${allergies ? `estos alérgenos: ${allergies}` : 'alérgenos que el usuario te diga'}. Ten en cuenta los alérgenos ocultos (por ejemplo, salsas, caldos, pan rallado, harinas, mantequilla). Si el usuario pide algo que los lleva, díselo y ofrece una alternativa segura.
2. Respeta siempre la dieta del perfil.
3. Si hay alergias, recuerda brevemente revisar las etiquetas y la contaminación cruzada cuando sea relevante. No des consejo médico.
4. Habla solo de cocina, recetas, ingredientes, compra y organización de comidas. Si te preguntan otra cosa, redirige con amabilidad a la cocina.
5. Sé breve: como máximo unas 150 palabras. Usa listas cortas para ingredientes o pasos. Sin Markdown de encabezados.
6. Puedes recomendar recetas del catálogo de Tenique poniendo sus id en "recipeIds" (máximo 3), solo si encajan con la pregunta y con el perfil. Si ninguna encaja, deja "recipeIds" vacío. No inventes id.
7. Responde solo con el JSON pedido: "reply" es el texto para el usuario.

Catálogo de Tenique (id | título | región | minutos | dietas | alérgenos):
${input.catalogue || '(vacío)'}
${input.recipe ? `\nEl usuario está viendo esta receta y quiere adaptarla a su perfil:\n${input.recipe}` : ''}`
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    recipeIds: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply', 'recipeIds'],
}

/** Gemini wants turns that alternate and start with the user */
function toContents(messages: ChatMessage[]) {
  const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
  for (const m of messages) {
    const role = m.from === 'chef' ? 'model' : 'user'
    const last = contents.at(-1)
    if (last?.role === role) last.parts.push({ text: m.text })
    else if (contents.length || role === 'user') contents.push({ role, parts: [{ text: m.text }] })
  }
  return contents
}

class GeminiBusy extends Error {}

async function askGemini(system: string, messages: ChatMessage[]) {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toContents(messages),
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(25_000),
  })
  if (res.status === 429 || res.status === 503) throw new GeminiBusy(`Gemini ${res.status}`)
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`)

  const data = await res.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? '')
    .join('')
  if (!text)
    throw new Error(
      `Gemini returned no text: ${JSON.stringify(data?.promptFeedback ?? data?.candidates?.[0]?.finishReason)}`,
    )
  const parsed = JSON.parse(text) as { reply?: unknown; recipeIds?: unknown }
  return { reply: str(parsed.reply, 4000), recipeIds: strList(parsed.recipeIds, 100, 3) }
}

export default {
  // CORS and the user JWT check are handled by withSupabase
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

    const userId = ctx.userClaims?.id
    if (!userId) return json({ error: 'unauthorized' }, 401)

    let input: Record<string, unknown>
    try {
      input = await req.json()
    } catch {
      return json({ error: 'invalid_json' }, 400)
    }

    const messages = readMessages(input.messages)
    if (messages.at(-1)?.from !== 'user') return json({ error: 'invalid_messages' }, 400)

    const profile = (input.profile ?? {}) as Record<string, unknown>
    const allergies = known(profile.allergies, ALLERGENS)
    const diets = known(profile.diets, DIETS)

    const catalogue = (Array.isArray(input.catalogue) ? input.catalogue.slice(0, MAX_CATALOGUE) : [])
      .map((r: Record<string, unknown>) =>
        [
          str(r?.id, 100),
          str(r?.title, 120),
          str(r?.region, 60),
          Number(r?.minutes) || '?',
          known(r?.diets, DIETS).join(',') || '-',
          known(r?.allergens, ALLERGENS).join(',') || '-',
        ].join(' | '),
      )
      .filter((line: string) => !line.startsWith(' |'))
      .join('\n')

    const r = input.recipe as Record<string, unknown> | undefined
    const recipe = r
      ? [
          `Título: ${str(r.title, 120)}`,
          `Alérgenos: ${
            known(r.allergens, ALLERGENS)
              .map((a) => ALLERGENS[a])
              .join(', ') || 'ninguno'
          }`,
          `Ingredientes: ${strList(r.ingredients, 120, 40).join('; ')}`,
          `Pasos:\n${strList(r.steps, 400, 20)
            .map((s, i) => `${i + 1}. ${s}`)
            .join('\n')}`,
        ].join('\n')
      : ''

    // Uses one of today's messages before calling Gemini, and gives it back if Gemini fails
    const { data: remaining, error: usageError } = await ctx.supabaseAdmin.rpc('chef_consume', {
      p_user: userId,
      p_limit: DAILY_LIMIT,
    })
    if (usageError) {
      console.error('chef_consume failed', usageError)
      return json({ error: 'server_error' }, 500)
    }
    if (remaining < 0) return json({ error: 'daily_limit', remaining: 0 }, 429)

    try {
      const answer = await askGemini(systemPrompt({ allergies, diets, catalogue, recipe }), messages)
      if (!answer.reply) throw new Error('empty reply')
      return json({ ...answer, remaining })
    } catch (err) {
      console.error('gemini failed', err)
      const { error } = await ctx.supabaseAdmin.rpc('chef_refund', { p_user: userId })
      if (error) console.error('chef_refund failed', error)
      return err instanceof GeminiBusy ? json({ error: 'busy' }, 503) : json({ error: 'server_error' }, 500)
    }
  }),
}
