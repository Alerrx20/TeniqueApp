import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../shared/lib/supabase'
import type { Allergen, Diet, Recipe } from '../recipes/domain/recipe'

export const DAILY_LIMIT = 10

export interface ChatTurn {
  from: 'user' | 'chef'
  text: string
}

export interface ChefAnswer {
  reply: string
  recipeIds: string[]
  remaining: number
}

/** Shown to the user as the chef's answer when the AI could not reply */
export class ChefFailure extends Error {
  /** Messages left today, when the server said so */
  readonly remaining?: number

  constructor(message: string, remaining?: number) {
    super(message)
    this.remaining = remaining
  }
}

/** The recipes the chef may suggest, without the parts the prompt does not need */
const catalogue = (recipes: Recipe[]) =>
  recipes.map(({ id, title, region, category, minutes, diets, allergens }) => ({
    id,
    title,
    region,
    category,
    minutes,
    diets,
    allergens,
  }))

const recipeContext = (r: Recipe) => ({
  id: r.id,
  title: r.title,
  allergens: r.allergens,
  ingredients: r.ingredients.map((i) => `${i.quantity} ${i.unit} ${i.name}${i.note ? ` (${i.note})` : ''}`),
  steps: r.steps.map((s) => s.text),
})

/** Asks the Chef IA (chef-chat Edge Function, backed by Gemini). Needs a signed-in user. */
export async function askChef(input: {
  messages: ChatTurn[]
  allergies: Allergen[]
  diets: Diet[]
  recipe?: Recipe
  /** Published recipes the chef may suggest */
  catalogue: Recipe[]
}): Promise<ChefAnswer> {
  if (!supabase) throw new ChefFailure('El Chef IA aún no está activado en esta versión.')

  const { data, error } = await supabase.functions.invoke<ChefAnswer>('chef-chat', {
    body: {
      messages: input.messages,
      profile: { allergies: input.allergies, diets: input.diets },
      catalogue: catalogue(input.catalogue),
      recipe: input.recipe && recipeContext(input.recipe),
    },
  })
  if (!error && data) return data

  let code: string | undefined
  if (error instanceof FunctionsHttpError) {
    code = await error.context
      .json()
      .then((b: { error?: string }) => b.error)
      .catch(() => undefined)
  }
  console.error('[chef] chef-chat failed', code ?? error)
  if (code === 'daily_limit') throw new ChefFailure('Has usado tus mensajes de hoy. Vuelves a tener a las 00:00.', 0)
  if (code === 'busy')
    throw new ChefFailure('Ahora mismo tengo mucha gente en la cocina. Prueba otra vez en un minuto.')
  throw new ChefFailure('No he podido responderte. Revisa tu conexión e inténtalo de nuevo.')
}

/** Today's date in the app's day (messages come back at 00:00 Canary time), as YYYY-MM-DD */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary' }).format(new Date())

/** Messages left today for the signed-in user */
export async function remainingToday(userId: string): Promise<number> {
  if (!supabase) return DAILY_LIMIT
  const { data, error } = await supabase
    .from('chef_usage')
    .select('messages')
    .eq('user_id', userId)
    .eq('day', today())
    .maybeSingle()
  if (error) console.error('[chef] usage', error)
  return Math.max(DAILY_LIMIT - (data?.messages ?? 0), 0)
}
