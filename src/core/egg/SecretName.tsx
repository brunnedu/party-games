// The game's name in the room header. Five quick taps open the hidden minigame.
import { useEffect, useRef, useState } from 'react'
import { t } from '../strings.de'

const TAPS = 5
const WITHIN_MS = 700

export function SecretName({ name, onFound }: { name: string; onFound: () => void }) {
  const taps = useRef({ count: 0, at: 0 })
  const [hint, setHint] = useState('')
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function tap() {
    const now = performance.now()
    const { count, at } = taps.current
    const next = now - at < WITHIN_MS ? count + 1 : 1
    taps.current = { count: next % TAPS, at: now }
    if (next < 3) return
    window.clearTimeout(timer.current)
    setHint(next < TAPS ? t.eggAlmost(TAPS - next) : t.eggFound)
    timer.current = window.setTimeout(() => setHint(''), 1200)
    // A moment to read the last hint first.
    if (next === TAPS) window.setTimeout(onFound, 500)
  }

  return (
    <>
      <span className="secret-name" onPointerDown={tap}>
        {name}
      </span>
      {hint && (
        <span className="egg-hint" role="status">
          {hint}
        </span>
      )}
    </>
  )
}
