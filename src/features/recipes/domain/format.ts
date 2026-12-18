import type { Unit } from './recipe'

/** Spanish labels for each unit, as shown in the ingredient list */
const UNIT_LABELS: Record<Unit, string> = {
  kg: 'kg',
  g: 'g',
  ml: 'ml',
  l: 'l',
  unit: '',
  tsp: 'cdta',
  bunch: 'manojo',
  pinch: 'pizca',
}

export const decimal = (v: number) => v.toString().replace('.', ',')

export const euros = (v: number) => v.toFixed(2).replace('.', ',') + ' €'

/** Readable fractions: 0.5 → ½, 1.25 → 1 ¼ */
export function fraction(v: number): string {
  const whole = Math.floor(v)
  const quarters = Math.round((v - whole) * 4)
  const w = quarters === 4 ? whole + 1 : whole
  const symbol = ['', '¼', '½', '¾', ''][quarters]
  return (w ? String(w) : '') + (symbol && w ? ' ' : '') + symbol || '¼'
}

/** Quantity scaled to the chosen servings, rounded the way a real kitchen would */
export function formatQuantity(q: number, unit: Unit, factor: number): string {
  let v = q * factor
  if (unit === 'g' || unit === 'ml') {
    v = v >= 100 ? Math.round(v / 10) * 10 : Math.max(5, Math.round(v / 5) * 5)
    if (v >= 1000) return decimal(v / 1000) + (unit === 'g' ? ' kg' : ' l')
    return `${v} ${unit}`
  }
  if (unit === 'kg') return v < 1 ? `${Math.round(v * 20) * 50} g` : `${decimal(Math.round(v * 4) / 4)} kg`
  if (unit === 'pinch') return `1 ${UNIT_LABELS.pinch}`
  return unit === 'unit' ? fraction(v) : `${fraction(v)} ${UNIT_LABELS[unit]}`
}

/** "≈ 0,85 €" or nothing when the author gave no estimate */
export const approxPrice = (perServing: number | null, servings = 1, suffix = '') =>
  perServing === null ? '' : `≈ ${euros(perServing * servings)}${suffix}`

/** Average rating, or "Nueva" while nobody has rated it */
export const ratingLabel = (rating: number, count: number) => (count ? decimal(rating) : 'Nueva')
