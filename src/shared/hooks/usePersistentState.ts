import { useCallback, useSyncExternalStore } from 'react'

/*
 * Tiny localStorage-backed store. Every component that uses the same key
 * shares the same value (e.g. the shopping list page and the badge in the sidebar).
 */
const cache = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()

function read<T>(key: string, initial: T): T {
  if (!cache.has(key)) {
    try {
      const stored = localStorage.getItem(key)
      cache.set(key, stored ? (JSON.parse(stored) as T) : initial)
    } catch {
      cache.set(key, initial)
    }
  }
  return cache.get(key) as T
}

function subscribe(key: string, listener: () => void) {
  const set = listeners.get(key) ?? new Set()
  set.add(listener)
  listeners.set(key, set)
  return () => set.delete(listener)
}

type Updater<T> = T | ((prev: T) => T)

/** useState backed by localStorage and shared between components, so the PWA remembers it between visits */
export function usePersistentState<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    (listener) => subscribe(key, listener),
    () => read(key, initial),
  )

  const setValue = useCallback(
    (next: Updater<T>) => {
      const prev = read(key, initial)
      const value = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      cache.set(key, value)
      localStorage.setItem(key, JSON.stringify(value))
      listeners.get(key)?.forEach((l) => l())
    },
    // `initial` is only used the first time the key is read
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )

  return [value, setValue] as const
}
