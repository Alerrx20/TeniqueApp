import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../../shared/lib/supabase'
import { UploadFailure, uploadImage } from '../../../shared/media/uploadImage'

/** Shown to the user when the AI photo could not be made */
export class PhotoFailure extends Error {}

/** Photos a user can make per day (must match DAILY_LIMIT in supabase/functions/recipe-photo) */
export const DAILY_PHOTOS = 5

type Input = { recipeId: string } | { title: string; description?: string; ingredients?: string[]; steps?: string[] }

/**
 * Makes a photo of the dish with AI (recipe-photo Edge Function), compresses it here like any
 * uploaded photo and returns its public URL. With a recipeId the photo is also put on that recipe.
 */
export async function generatePhoto(input: Input): Promise<string> {
  const { image, mimeType } = await callFunction<{ image: string; mimeType: string }>(input)
  const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0))
  let photoUrl: string
  try {
    photoUrl = await uploadImage(new File([bytes], 'ai-photo', { type: mimeType }), 'recipe')
  } catch (err) {
    throw new PhotoFailure(err instanceof UploadFailure ? err.message : 'No se ha podido guardar la foto.')
  }
  if ('recipeId' in input) await callFunction({ recipeId: input.recipeId, photoUrl })
  return photoUrl
}

/** Puts a photo chosen by an admin on a catalogue recipe, which has no editor */
export async function uploadCataloguePhoto(recipeId: string, file: File, aiGenerated: boolean): Promise<void> {
  let photoUrl: string
  try {
    photoUrl = await uploadImage(file, 'recipe')
  } catch (err) {
    throw new PhotoFailure(err instanceof UploadFailure ? err.message : 'No se ha podido subir la foto.')
  }
  await callFunction({ recipeId, photoUrl, aiGenerated })
}

async function callFunction<T>(body: Input | { recipeId: string; photoUrl: string; aiGenerated?: boolean }): Promise<T> {
  if (!supabase) throw new PhotoFailure('Las cuentas aún no están activadas en esta versión.')
  const { data, error } = await supabase.functions.invoke<T>('recipe-photo', { body })
  if (!error && data) return data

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
