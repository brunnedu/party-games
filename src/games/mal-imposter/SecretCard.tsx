import { useHold } from '../../core/ui/useHold'
import type { Snapshot } from './api'
import { s } from './strings.de'

/**
 * Category and role. The role is only on screen while the card is held down.
 * Hidden, it looks the same for the imposter and everyone else.
 */
export function SecretCard({ snapshot: { game, role } }: { snapshot: Snapshot }) {
  const { held, holdProps } = useHold()
  const category = (
    <span className="muted">
      {s.category}: <strong>{game.category}</strong>
    </span>
  )

  // Someone who joined after the round started has no role.
  if (!role) return <p className="center">{category}</p>

  return (
    <button type="button" className="card center secret secret-strip hold-button" {...holdProps}>
      {category}
      {!held ? (
        <strong>🤫 {s.holdToReveal}</strong>
      ) : role.is_imposter ? (
        <span className="secret-strip-word imposter">{s.youAreImposter}</span>
      ) : (
        <span className="secret-strip-word">{role.word}</span>
      )}
    </button>
  )
}
