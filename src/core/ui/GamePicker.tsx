import type { CSSProperties } from 'react'
import type { GameDefinition } from '../game'
import { GAME_GROUPS } from '../../games/registry'
import { t } from '../strings.de'

/**
 * The host's list of games for the next round in this room. A game that has
 * fewer seats than there are people is greyed out; one that needs more people
 * can be picked (the lobby then asks for them).
 */
export function GamePicker({
  current,
  playerCount,
  disabled,
  onPick,
  onClose,
}: {
  current: GameDefinition
  playerCount: number
  disabled?: boolean
  onPick: (game: GameDefinition) => void
  onClose: () => void
}) {
  return (
    <section className="card stack game-picker">
      <div className="picker-head">
        <h2>{t.pickGameTitle}</h2>
        <button type="button" className="link-button" onClick={onClose}>
          {t.closePicker}
        </button>
      </div>
      {GAME_GROUPS.map((group) => (
        <div key={group.id} className="stack">
          <h3 className="hub-group">{t.groups[group.id]}</h3>
          <ul className="picker-list">
            {group.games.map((game) => {
              const isCurrent = game.id === current.id
              const full = playerCount > game.maxPlayers
              const note = isCurrent
                ? t.currentGame
                : full
                  ? t.atMostPlayers(game.maxPlayers)
                  : playerCount < game.minPlayers
                    ? t.needsPlayers(game.minPlayers)
                    : (game.playersLabel ?? t.players(game.minPlayers, game.maxPlayers))
              return (
                <li key={game.id}>
                  <button
                    type="button"
                    className="picker-row"
                    aria-current={isCurrent || undefined}
                    disabled={disabled || full || isCurrent}
                    onClick={() => onPick(game)}
                  >
                    <span
                      className="picker-art"
                      style={{ '--game-color': game.color } as CSSProperties}
                      aria-hidden
                    >
                      <game.Logo />
                    </span>
                    <span className="picker-text">
                      <strong>{game.name}</strong>
                      <span className="muted">{note}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}
