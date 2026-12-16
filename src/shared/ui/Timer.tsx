import { formatClock, remainingMs, type Timer, type TimersApi } from '../timers/useTimers'
import { Icon } from './Icon'

type Actions = Pick<TimersApi, 'pause' | 'resume' | 'reset' | 'addMinute' | 'remove'>

/** Full countdown card: big clock, play/pause, reset, +1 min and a visible "done" state */
export function TimerCard({ timer: t, now, actions }: { timer: Timer; now: number; actions: Actions }) {
  const left = remainingMs(t, now)
  const progress = t.duration ? 1 - left / t.duration : 1
  const done = t.status === 'done'
  return (
    <div className={`timer ${t.status}`} role="timer" aria-label={`Temporizador ${t.label}`}>
      <div className="timer-head">
        <Icon name="timer" small />
        <span>{done ? '¡Tiempo!' : t.label}</span>
        <button className="timer-x" onClick={() => actions.remove(t.id)} aria-label="Quitar temporizador">
          <Icon name="x" small />
        </button>
      </div>
      <div className="timer-clock" aria-live={done ? 'assertive' : 'off'}>
        {done ? '00:00' : formatClock(left)}
        <i className="timer-bar" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="timer-actions">
        {t.status === 'running' ? (
          <button className="timer-main" onClick={() => actions.pause(t.id)} aria-label="Pausar">
            <Icon name="pause" />
          </button>
        ) : t.status === 'paused' ? (
          <button className="timer-main" onClick={() => actions.resume(t.id)} aria-label="Reanudar">
            <Icon name="play" />
          </button>
        ) : (
          <button className="timer-main" onClick={() => actions.reset(t.id)} aria-label="Reiniciar">
            <Icon name="reset" />
          </button>
        )}
        <button className="timer-btn" onClick={() => actions.addMinute(t.id)}>
          +1 min
        </button>
        {!done && (
          <button className="timer-btn icon" onClick={() => actions.reset(t.id)} aria-label="Reiniciar">
            <Icon name="reset" small />
          </button>
        )}
      </div>
    </div>
  )
}

/** Compact indicator for timers that belong to another step; tapping it jumps there */
export function TimerPill({ timer: t, now, onClick }: { timer: Timer; now: number; onClick?: () => void }) {
  return (
    <button
      className={`timer-pill ${t.status}`}
      onClick={onClick}
      aria-label={`${t.label}: ${formatClock(remainingMs(t, now))}`}
    >
      <Icon name={t.status === 'paused' ? 'pause' : 'timer'} small />
      <span>{t.status === 'done' ? '¡Listo!' : formatClock(remainingMs(t, now))}</span>
      <small>{t.label}</small>
    </button>
  )
}
