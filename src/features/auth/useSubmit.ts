import { useState, type FormEvent } from 'react'
import { AuthFailure } from './AuthFailure'

/** Busy and error state for a form whose action can fail with a user-facing message */
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof AuthFailure ? err.message : 'Algo ha fallado. Inténtalo de nuevo.')
      if (!(err instanceof AuthFailure)) console.error(err)
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, onSubmit }
}
