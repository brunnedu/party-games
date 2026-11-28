// A game's short rules, sliding up over the room. It only opens when asked for, and
// the game and its timers carry on behind it.
import { useEffect, useId, useRef, type CSSProperties } from 'react'
import type { Rules } from '../game'
import { t } from '../strings.de'

// Taps right after opening are ignored, so that a double tap on the link that
// opened the sheet doesn't close it again.
const TAP_GUARD_MS = 350

export function RulesSheet({
  rules,
  color,
  onClose,
}: {
  rules: Rules
  /** The game's color, used for the step numbers. */
  color: string
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const openedAt = useRef(0)
  // Closing goes one step back in history, which must happen only once.
  const closing = useRef(false)
  const id = useId()

  useEffect(() => {
    const element = dialog.current!
    openedAt.current = performance.now()
    element.showModal()
    // Start on the sheet itself. Otherwise the close button opens with a focus ring.
    element.focus()
    return () => element.close()
  }, [])

  function close() {
    if (closing.current) return
    closing.current = true
    onClose()
  }

  const tap = () => {
    if (performance.now() - openedAt.current >= TAP_GUARD_MS) close()
  }

  return (
    <dialog
      ref={dialog}
      className="rules-sheet"
      tabIndex={-1}
      style={{ '--game-color': color } as CSSProperties}
      aria-labelledby={id}
      // Escape.
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      // In case the browser closes it on its own.
      onClose={(e) => {
        if (!e.currentTarget.open) close()
      }}
      // The content fills the dialog, so only the backdrop hits the element itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) tap()
      }}
    >
      <div className="rules-head">
        <h2 id={id}>{t.rulesTitle}</h2>
        <button type="button" className="rules-close" aria-label={t.close} onClick={tap}>
          ✕
        </button>
      </div>
      <div className="rules-body">
        <ol className="rules-steps">
          {rules.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              {step.text}
            </li>
          ))}
        </ol>
        {rules.sections.map((section) => (
          <details key={section.title}>
            <summary>{section.title}</summary>
            <ul>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <div className="rules-done">
        <button type="button" className="button" onClick={tap}>
          {t.rulesDone}
        </button>
      </div>
    </dialog>
  )
}
