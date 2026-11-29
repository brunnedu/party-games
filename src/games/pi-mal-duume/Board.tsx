// The guesses in rising order, with the chips lying on them.
import type { Player } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { TOO_HIGH_ODDS, type Bet, type Slot } from './api'
import { formatNumber } from './numbers'
import { s } from './strings.de'

/** The name of a place on the board; 0 is "all guesses too high". */
export function slotName(slots: readonly Slot[], index: number, unit: string) {
  const slot = slots[index - 1]
  return slot ? formatNumber(slot.value, unit) : s.tooHigh
}

export function slotOdds(slots: readonly Slot[], index: number) {
  return slots[index - 1]?.odds ?? TOO_HIGH_ODDS
}

export function Board({
  slots,
  unit,
  bets,
  playerOf,
  nameOf,
  winner,
  onPlace,
}: {
  slots: readonly Slot[]
  unit: string
  bets: readonly Bet[]
  playerOf: (id: string) => Player | undefined
  nameOf: (id: string) => string
  /** Only set once the question is resolved. */
  winner?: number
  /** Shows a button on every place to put a chip there. */
  onPlace?: { disabled: boolean; place: (index: number) => void }
}) {
  // From "all too high", which lies below the lowest guess, upwards.
  const places = [0, ...slots.map((_, i) => i + 1)]
  return (
    <ol className="pimal-board">
      {places.map((index) => {
        const slot = slots[index - 1]
        const name = slotName(slots, index, unit)
        const odds = slotOdds(slots, index)
        const chips = bets.filter((b) => b.slot === index)
        const classes = ['pimal-slot']
        if (!slot) classes.push('too-high')
        if (winner === index) classes.push('winner')
        return (
          <li key={index} className={classes.join(' ')}>
            <span className="pimal-odds" aria-label={s.oddsLabel(odds)}>
              {s.odds(odds)}
            </span>
            <span className="pimal-guess">
              <strong className={slot ? 'pimal-value' : undefined}>{name}</strong>
              {slot && <span className="muted">{slot.authors.map((a) => a.name).join(', ')}</span>}
              {winner === index && <span className="pimal-winner-tag">{s.winner}</span>}
            </span>
            {onPlace && (
              <button
                type="button"
                className="pimal-place"
                aria-label={s.placeOn(name)}
                disabled={onPlace.disabled}
                onClick={() => onPlace.place(index)}
              >
                {s.place}
              </button>
            )}
            {chips.length > 0 && (
              <ul className="pimal-chips">
                {chips.map((b) => (
                  <li key={`${b.player_id}:${b.chip}`}>
                    <Avatar player={playerOf(b.player_id)} small />
                    <span>
                      {nameOf(b.player_id)}
                      {b.extra > 0 && <strong> +{formatNumber(b.extra)}</strong>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
