/**
 * Finds cooking durations in a step's text ("Cuécelas 20 minutos", "al menos 1 hora",
 * "media hora", "10-15 min", "30 segundos") so the cooking mode can offer a one-tap timer.
 */
export interface Duration {
  /** Total length in seconds */
  seconds: number
  /** Short label for the button, e.g. "20 min", "1 h 30 min" */
  label: string
}

const WORD_NUMBERS: Record<string, number> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  quince: 15,
  veinte: 20,
  treinta: 30,
}

const UNIT_SECONDS: [RegExp, number][] = [
  [/^h(oras?)?$/, 3600],
  [/^min(utos?|s)?$/, 60],
  [/^(s|seg(undos?|s)?)$/, 1],
]

const NUMBER = `(\\d+(?:[.,]\\d+)?|${Object.keys(WORD_NUMBERS).join('|')})`
// "20 minutos", "10-15 min", "10 a 15 minutos", "1 hora y media"
const PATTERN = new RegExp(
  `\\b${NUMBER}(?:\\s*(?:-|–|a)\\s*${NUMBER})?\\s*(horas?|h|minutos?|mins?|segundos?|segs?|s)\\b(\\s+y\\s+media)?`,
  'gi',
)
const HALF_HOUR = /\bmedia\s+hora\b/gi

const toNumber = (raw: string) => WORD_NUMBERS[raw.toLowerCase()] ?? Number(raw.replace(',', '.'))
const unitSeconds = (unit: string) => UNIT_SECONDS.find(([re]) => re.test(unit.toLowerCase()))?.[1] ?? 0

export function formatDurationLabel(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h) return m ? `${h} h ${m} min` : `${h} h`
  if (m) return s ? `${m} min ${s} s` : `${m} min`
  return `${s} s`
}

export function parseDurations(text: string): Duration[] {
  const found: { index: number; seconds: number }[] = []

  for (const m of text.matchAll(PATTERN)) {
    const [, from, to, unit, half] = m
    const unitSec = unitSeconds(unit)
    if (!unitSec) continue
    // For ranges ("10-15 min") use the upper bound: it is easier to stop early than to guess more time
    const amount = toNumber(to ?? from) + (half && unitSec === 3600 ? 0.5 : 0)
    const seconds = Math.round(amount * unitSec)
    if (seconds > 0 && seconds <= 24 * 3600) found.push({ index: m.index ?? 0, seconds })
  }
  for (const m of text.matchAll(HALF_HOUR)) found.push({ index: m.index ?? 0, seconds: 1800 })

  const unique = new Map<number, Duration>()
  for (const { seconds } of found.sort((a, b) => a.index - b.index))
    if (!unique.has(seconds)) unique.set(seconds, { seconds, label: formatDurationLabel(seconds) })
  return [...unique.values()]
}
