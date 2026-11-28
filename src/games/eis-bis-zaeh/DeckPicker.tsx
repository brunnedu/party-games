import type { DeckChoice } from './questions'
import { s } from './strings.de'
import './eis-bis-zaeh.css'

/** Classic, 18+ or both. The host chooses, everyone sees. */
export function DeckPicker({
  decks,
  isHost,
  busy,
  onChange,
}: {
  decks: DeckChoice
  isHost: boolean
  busy: boolean
  onChange: (decks: DeckChoice) => void
}) {
  return (
    <div className="stack">
      <strong id="decks-label">{s.decksTitle}</strong>
      <div className="tabs deck-tabs" role="group" aria-labelledby="decks-label">
        {(['classic', 'adult', 'mixed'] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={decks === choice}
            disabled={!isHost || busy}
            onClick={() => onChange(choice)}
          >
            {s.decks[choice]}
          </button>
        ))}
      </div>
      <p className="muted">{s.decksHelp[decks]}</p>
    </div>
  )
}
