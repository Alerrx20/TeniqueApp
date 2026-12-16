import type { MediaKind } from '../lib/database.types'
import { supabase } from '../lib/supabase'

/** Longest side in pixels for each kind of image */
const MAX_SIDE: Record<MediaKind, number> = { avatar: 512, recipe: 1600, step: 1200 }
const QUALITY = 0.82

export class UploadFailure extends Error {}

/** Scales the image down and re-encodes it (WebP, or JPEG where the browser can't write WebP) */
async function compress(file: File, maxSide: number): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new UploadFailure('Ese archivo no es una imagen.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new UploadFailure('No se ha podido abrir la imagen. Prueba con otra en JPG o PNG.')
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const encode = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, QUALITY))
  const webp = await encode('image/webp')
  // Safari returns PNG when asked for WebP
  const blob = webp?.type === 'image/webp' ? webp : await encode('image/jpeg')
  if (!blob) throw new UploadFailure('No se ha podido preparar la imagen.')
  return blob
}

/**
 * Uploads an image to Cloudflare R2 and returns its public URL.
 * The r2-upload-url Edge Function checks the session and signs a one-off upload URL,
 * so the R2 keys never reach the browser.
 */
export async function uploadImage(file: File, kind: MediaKind): Promise<string> {
  if (!supabase) throw new UploadFailure('Las cuentas aún no están activadas en esta versión.')
  const blob = await compress(file, MAX_SIDE[kind])

  const { data, error } = await supabase.functions.invoke<{ uploadUrl: string; publicUrl: string }>('r2-upload-url', {
    body: { kind, contentType: blob.type, bytes: blob.size },
  })
  if (error || !data) {
    console.error('[upload] signing failed', error)
    throw new UploadFailure('No se ha podido subir la imagen. Inténtalo de nuevo.')
  }

  let res: Response
  try {
    res = await fetch(data.uploadUrl, { method: 'PUT', body: blob, headers: { 'Content-Type': blob.type } })
  } catch (err) {
    // Usually the bucket's CORS policy or a wrong R2 account id / bucket name in the function secrets
    console.error('[upload] could not reach R2', err)
    throw new UploadFailure('No se ha podido subir la imagen. Revisa tu conexión e inténtalo de nuevo.')
  }
  if (!res.ok) {
    console.error('[upload] R2 rejected the upload', res.status, await res.text())
    throw new UploadFailure('No se ha podido subir la imagen. Inténtalo de nuevo.')
  }
  return data.publicUrl
}
