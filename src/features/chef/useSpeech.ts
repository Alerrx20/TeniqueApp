import { useEffect, useRef, useState } from 'react'

/* The Web Speech API is not in the TS DOM lib yet: describe the part we use. */
interface Recognition {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition
const w = globalThis as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition

/** Dictation in Spanish with the browser's speech recognition (Chrome, Edge, Safari). Hidden where unsupported. */
export function useSpeech({
  onStart,
  onText,
  onEnd,
}: {
  onStart: () => void
  onText: (t: string) => void
  onEnd: () => void
}) {
  const [listening, setListening] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const handlers = useRef({ onStart, onText, onEnd })
  useEffect(() => {
    handlers.current = { onStart, onText, onEnd }
  })
  useEffect(() => () => rec.current?.stop(), [])

  const toggle = () => {
    if (!Ctor) return
    if (listening) return rec.current?.stop()
    const r = new Ctor()
    r.lang = 'es-ES'
    r.interimResults = true
    r.onresult = (e) =>
      handlers.current.onText(
        Array.from(e.results)
          .map((res) => res[0].transcript)
          .join(''),
      )
    r.onend = r.onerror = () => {
      setListening(false)
      handlers.current.onEnd()
    }
    rec.current = r
    r.start()
    setListening(true)
    handlers.current.onStart()
  }

  return { supported: Boolean(Ctor), listening, toggle }
}
