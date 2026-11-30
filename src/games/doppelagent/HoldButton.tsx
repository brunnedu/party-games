// "Hold to guess": one slip must not hit an assassin, and a dialog for every
// guess would be tiring.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { s } from './strings.de'

/** Keep in sync with the fill animation in the stylesheet. */
const HOLD_MS = 600
/** A finger that moves further than this is scrolling, not holding. */
const MOVE_LIMIT_PX = 12
/** How long a too short tap explains itself. */
const HINT_MS = 1500

export function HoldButton({
  word,
  disabled,
  onHeld,
  onActivate,
}: {
  /** The chosen word; null while there is none. */
  word: string | null
  disabled: boolean
  onHeld: () => void
  /** Keyboards and screen readers can't be relied on to hold: ask them instead. */
  onActivate: () => void
}) {
  const [holding, setHolding] = useState(false)
  const [hint, setHint] = useState(false)
  const hold = useRef<{ timer: number; x: number; y: number }>(undefined)
  const hintTimer = useRef(0)

  function stop() {
    if (!hold.current) return false
    window.clearTimeout(hold.current.timer)
    hold.current = undefined
    setHolding(false)
    return true
  }

  // Never finish a hold in the background, or after the button is gone.
  useEffect(() => {
    const cancel = () => void stop()
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', cancel)
      cancel()
      window.clearTimeout(hintTimer.current)
    }
  }, [])

  // A hold belongs to the word it started on.
  useEffect(() => {
    stop()
    setHint(false)
  }, [word])

  function start(e: PointerEvent) {
    // Only the first finger, or the main mouse button.
    if (!e.isPrimary || e.button !== 0) return
    stop()
    window.clearTimeout(hintTimer.current)
    setHint(false)
    setHolding(true)
    hold.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        stop()
        // A short buzz where the phone offers it (not on iPhones).
        navigator.vibrate?.(30)
        onHeld()
      }, HOLD_MS),
    }
  }

  // Touch screens keep sending events to the button after the finger slid off, so
  // the distance is checked instead of waiting for "pointerleave".
  function move(e: PointerEvent) {
    const from = hold.current
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > MOVE_LIMIT_PX) stop()
  }

  function release() {
    if (!stop()) return
    setHint(true)
    hintTimer.current = window.setTimeout(() => setHint(false), HINT_MS)
  }

  return (
    <button
      type="button"
      className={holding ? 'button doppel-hold holding' : 'button doppel-hold'}
      disabled={disabled || word === null}
      aria-label={word === null ? s.tapWord : s.holdLabel(word)}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={release}
      onPointerLeave={stop}
      // The browser took over, for example to scroll.
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // Taps and mouse clicks count their clicks; other activations don't.
        if (e.detail === 0) onActivate()
      }}
    >
      <span aria-live="polite">
        {word === null ? s.tapWord : hint ? s.holdLonger : s.hold(word)}
      </span>
    </button>
  )
}
