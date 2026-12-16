import { useCallback, useEffect, useRef, useState } from 'react'

export type TimerStatus = 'running' | 'paused' | 'done'

export interface Timer {
  id: number
  label: string
  /** Optional owner, e.g. the cooking step that created it */
  tag?: number
  /** Total length in ms (grows with +1 min) */
  duration: number
  status: TimerStatus
  /** Wall-clock end while running: robust to throttled tabs and a locked phone */
  endAt: number
  /** Time left while paused */
  left: number
}

const MINUTE = 60_000

/** Milliseconds left for a timer at time `now` */
export const remainingMs = (t: Timer, now: number) =>
  t.status === 'running' ? Math.max(0, t.endAt - now) : t.status === 'paused' ? t.left : 0

/** "05:00", "1:02:03" */
export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Short beep + vibration when a timer finishes (best effort, no extra assets) */
function alarm() {
  navigator.vibrate?.([300, 150, 300, 150, 300])
  try {
    const ctx = new AudioContext()
    ;[0, 0.35, 0.7].forEach((at) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at)
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25)
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + at)
      osc.stop(ctx.currentTime + at + 0.3)
    })
    window.setTimeout(() => ctx.close(), 1500)
  } catch {
    // Audio not available: vibration (if any) is enough
  }
}

/**
 * Several countdown timers at once (e.g. potatoes boiling while the mojo is made).
 * Returns the timers, the current time (ticks while any is running) and the actions.
 */
export function useTimers() {
  const [timers, setTimers] = useState<Timer[]>([])
  const [now, setNow] = useState(() => Date.now())
  const nextId = useRef(1)
  const running = timers.some((t) => t.status === 'running')

  const latest = useRef(timers)
  useEffect(() => {
    latest.current = timers
  }, [timers])

  // Tick only while something runs; finish timers that reached zero
  useEffect(() => {
    if (!running) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      const due = latest.current.filter((x) => x.status === 'running' && x.endAt <= t).map((x) => x.id)
      if (!due.length) return
      setTimers((list) => list.map((x) => (due.includes(x.id) ? { ...x, status: 'done', left: 0 } : x)))
      alarm()
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [running])

  const update = useCallback((id: number, fn: (t: Timer, now: number) => Timer) => {
    const t = Date.now()
    setNow(t)
    setTimers((list) => list.map((x) => (x.id === id ? fn(x, t) : x)))
  }, [])

  const start = useCallback((seconds: number, label: string, tag?: number) => {
    const t = Date.now()
    const ms = seconds * 1000
    const timer: Timer = { id: nextId.current++, label, tag, duration: ms, status: 'running', endAt: t + ms, left: ms }
    setNow(t)
    setTimers((list) => [...list, timer])
    return timer.id
  }, [])

  const pause = useCallback(
    (id: number) => update(id, (x, t) => (x.status === 'running' ? { ...x, status: 'paused', left: x.endAt - t } : x)),
    [update],
  )
  const resume = useCallback(
    (id: number) => update(id, (x, t) => (x.status === 'paused' ? { ...x, status: 'running', endAt: t + x.left } : x)),
    [update],
  )
  /** Back to the full time, paused */
  const reset = useCallback(
    (id: number) => update(id, (x) => ({ ...x, status: 'paused', left: x.duration, endAt: 0 })),
    [update],
  )
  /** +1 minute; a finished timer starts again with one minute */
  const addMinute = useCallback(
    (id: number) =>
      update(id, (x, t) =>
        x.status === 'done'
          ? { ...x, status: 'running', duration: x.duration + MINUTE, endAt: t + MINUTE }
          : x.status === 'running'
            ? { ...x, duration: x.duration + MINUTE, endAt: x.endAt + MINUTE }
            : { ...x, duration: x.duration + MINUTE, left: x.left + MINUTE },
      ),
    [update],
  )
  const remove = useCallback((id: number) => setTimers((list) => list.filter((x) => x.id !== id)), [])

  return { timers, now, start, pause, resume, reset, addMinute, remove }
}

export type TimersApi = ReturnType<typeof useTimers>
