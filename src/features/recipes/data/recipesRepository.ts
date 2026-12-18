import type { RecipeIngredientRow, RecipeRow, RecipeStepRow } from '../../../shared/lib/database.types'
import { supabase } from '../../../shared/lib/supabase'
import type { Recipe, RecipeStatus, Tone } from '../domain/recipe'

/*
 * Recipes in Supabase (tables recipes, recipe_ingredients and recipe_steps).
 * Row level security decides what comes back: every published recipe plus the
 * signed-in user's own drafts.
 */

export class RecipeFailure extends Error {}

type Row = RecipeRow & {
  author: { display_name: string; avatar_url: string | null } | null
  recipe_ingredients: RecipeIngredientRow[]
  recipe_steps: RecipeStepRow[]
}

const SELECT = '*, author:profiles(display_name, avatar_url), recipe_ingredients(*), recipe_steps(*)'

/** Colours for the initial of community authors without a picture */
const AUTHOR_COLORS = ['#8A5A44', '#4F6B7A', '#6E7F3A', '#9A4A3A', '#5D5480', '#3F7468', '#A0702F']

/** Gradients for recipes without a photo: background, main, secondary, accent */
const TONES: Tone[] = [
  ['#3A2E24', '#B8864B', '#8C4A2B', '#6E7F3A'],
  ['#2E241D', '#C2672E', '#94391D', '#D7B25E'],
  ['#E8E1D6', '#C2341F', '#E06A3E', '#6F8A3A'],
  ['#2A221C', '#6B4429', '#A9612A', '#D7913B'],
  ['#EDE4D4', '#D3A15A', '#B67535', '#F4E6C8'],
  ['#2B2A22', '#5F7A35', '#9BAA5A', '#D9CCB6'],
]

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)
const pick = <T,>(list: T[], key: string) => list[Math.abs(hash(key)) % list.length]

/** A gradient that stays the same for the same title */
export const toneFor = (seed: string): Tone => pick(TONES, seed || 'tenique')

function fromRow(row: Row): Recipe {
  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position
  const authorName = row.author?.display_name.trim() || row.author_name
  return {
    id: row.id,
    title: row.title,
    description: row.description || undefined,
    region: row.region,
    category: row.category,
    minutes: row.minutes,
    difficulty: row.difficulty,
    pricePerServing: row.price_per_serving === null ? null : Number(row.price_per_serving),
    servings: row.servings,
    diets: row.diets,
    allergens: row.allergens,
    aiGenerated: row.ai_generated,
    official: row.official,
    authorId: row.author_id ?? undefined,
    author: row.official
      ? undefined
      : {
          name: authorName || 'Cocinero anónimo',
          color: row.author_color ?? pick(AUTHOR_COLORS, row.author_id ?? row.id),
          avatarUrl: row.author?.avatar_url ?? null,
        },
    status: row.status,
    rating: Number(row.rating),
    ratingCount: row.rating_count,
    tone: (row.tone.length === 4 ? row.tone : toneFor(row.title)) as Tone,
    photo: row.photo_url ?? undefined,
    ingredients: [...row.recipe_ingredients].sort(byPosition).map((i) => ({
      quantity: Number(i.quantity),
      unit: i.unit,
      name: i.name,
      note: i.note ?? undefined,
    })),
    steps: [...row.recipe_steps]
      .sort(byPosition)
      .map((s) => ({ text: s.body, ingredients: s.ingredient_positions, photo: s.photo_url ?? undefined })),
  }
}

/** Every recipe the current visitor may see, newest published first, official ones on top */
export async function fetchRecipes(): Promise<Recipe[]> {
  if (!supabase) throw new RecipeFailure('No hay servidor configurado.')
  const { data, error } = await supabase
    .from('recipes')
    .select(SELECT)
    .order('official', { ascending: false })
    .order('published_at', { ascending: false, nullsFirst: true })
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (error) {
    console.error('[recipes] fetch failed', error)
    throw new RecipeFailure('No se han podido cargar las recetas.')
  }
  return (data as unknown as Row[]).map(fromRow)
}

/** What the recipe editor sends: a recipe without the fields the server owns */
export interface RecipeDraft {
  title: string
  description: string
  region: string
  category: Recipe['category']
  minutes: number
  difficulty: Recipe['difficulty']
  servings: number
  pricePerServing: number | null
  diets: Recipe['diets']
  allergens: Recipe['allergens']
  aiGenerated: boolean
  tone: Tone
  photo?: string
  status: RecipeStatus
  ingredients: Recipe['ingredients']
  steps: Recipe['steps']
}

/** Messages for the errors raised by save_recipe and the table checks */
function saveError(message: string): string {
  if (message.includes('incomplete_recipe')) return 'Para publicarla añade al menos un ingrediente y un paso.'
  if (message.includes('recipe_not_found')) return 'Esta receta ya no existe o no es tuya.'
  if (message.includes('not_signed_in')) return 'Inicia sesión para guardar tus recetas.'
  if (message.includes('check constraint')) return 'Revisa los datos de la receta: hay algún campo fuera de rango.'
  return 'No se ha podido guardar la receta. Inténtalo de nuevo.'
}

/** Creates (id null) or updates a recipe with its ingredients and steps in one transaction. Returns its id. */
export async function saveRecipe(id: string | null, d: RecipeDraft): Promise<string> {
  if (!supabase) throw new RecipeFailure('Las cuentas aún no están activadas en esta versión.')
  const { data, error } = await supabase.rpc('save_recipe', {
    p_id: id,
    p_recipe: {
      title: d.title.trim(),
      description: d.description.trim(),
      region: d.region.trim(),
      category: d.category,
      minutes: d.minutes,
      difficulty: d.difficulty,
      servings: d.servings,
      price_per_serving: d.pricePerServing,
      diets: d.diets,
      allergens: d.allergens,
      ai_generated: d.aiGenerated,
      tone: d.tone,
      photo_url: d.photo ?? null,
      status: d.status,
    },
    p_ingredients: d.ingredients.map((i) => ({
      quantity: i.quantity,
      unit: i.unit,
      name: i.name.trim(),
      note: i.note?.trim() || null,
    })),
    p_steps: d.steps.map((s) => ({ body: s.text.trim(), ingredient_positions: s.ingredients, photo_url: s.photo ?? null })),
  })
  if (error || !data) {
    console.error('[recipes] save failed', error)
    throw new RecipeFailure(saveError(error?.message ?? ''))
  }
  return data
}

export async function deleteRecipe(id: string): Promise<void> {
  if (!supabase) throw new RecipeFailure('Las cuentas aún no están activadas en esta versión.')
  const { error, count } = await supabase.from('recipes').delete({ count: 'exact' }).eq('id', id)
  if (error || !count) {
    console.error('[recipes] delete failed', error)
    throw new RecipeFailure('No se ha podido borrar la receta. Inténtalo de nuevo.')
  }
}
