import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../../shared/lib/supabase'

/** Shown to the user when the AI photo could not be made */
export class PhotoFailure extends Error {}

/** Photos a user can make per day (must match DAILY_LIMIT in supabase/functions/recipe-photo) */
export const DAILY_PHOTOS = 5

type Input = { recipeId: string } | { title: string; description?: string; ingredients?: string[] }

/**
 * Makes a photo of the dish with Gemini (recipe-photo Edge Function) and returns its public URL.
 * With a recipeId the photo is also saved into that recipe.
 */
export async function generatePhoto(input: Input): Promise<string> {
  if (!supabase) throw new PhotoFailure('Las cuentas aún no están activadas en esta versión.')
  const { data, error } = await supabase.functions.invoke<{ publicUrl: string; remaining: number }>(
    'recipe-photo',
    { body: input },
  )
  if (!error && data) return data.publicUrl

  let code: string | undefined
  if (error instanceof FunctionsHttpError) {
    code = await error.context
      .json()
      .then((b: { error?: string }) => b.error)
      .catch(() => undefined)
  }
  console.error('[photo] recipe-photo failed', code ?? error)
  if (code === 'daily_limit')
    throw new PhotoFailure(`Ya has creado ${DAILY_PHOTOS} fotos hoy. Mañana podrás hacer más.`)
  if (code === 'busy') throw new PhotoFailure('La IA está muy ocupada ahora mismo. Prueba otra vez en un minuto.')
  if (code === 'no_quota') throw new PhotoFailure('Se han acabado las fotos con IA por hoy. Prueba mañana.')
  if (code === 'invalid_title') throw new PhotoFailure('Ponle un título a la receta antes de crear la foto.')
  if (code === 'forbidden') throw new PhotoFailure('No puedes cambiar la foto de esta receta.')
  throw new PhotoFailure('No se ha podido crear la foto. Inténtalo de nuevo.')
}
