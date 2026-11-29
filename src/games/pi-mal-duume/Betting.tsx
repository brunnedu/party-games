import { useRef, useState } from 'react'
import { errorText } from '../../core/rpc'
import { ErrorMessage } from '../../core/ui/components'
import { AvatarProgress, Waiting } from '../../core/ui/Waiting'
import type { Bet, Chip } from './api'
import { Board, slotName, slotOdds } from './Board'
import { formatNumber } from './numbers'
import type { PhaseProps } from './phases'
import { s } from './strings.de'

type Hand = readonly [Chip, Chip]

const FREE: Chip = { slot: null, extra: 0 }

function handFrom(bets: readonly Bet[], userId: string): Hand {
  const own = (chip: 1 | 2): Chip => {
    const bet = bets.find((b) => b.player_id === userId && b.chip === chip)
    return bet ? { slot: bet.slot, extra: bet.extra } : FREE
  }
  return [own(1), own(2)]
}

function ChipRow({
  index,
  chip,
  other,
  score,
  target,
  odds,
  onChange,
}: {
  index: 0 | 1
  chip: Chip
  other: Chip
  score: number
  target: string
  odds: number
  onChange: (chip: Chip) => void
}) {
  // What is being typed, until the field is left.
  const [typed, setTyped] = useState<string>()
  const number = index + 1
  if (chip.slot === null) {
    return (
      <li className="pimal-hand">
        <strong>{s.chip(number)}</strong>
        <span className="muted">{s.chipFree}</span>
      </li>
    )
  }
  const most = Math.max(0, score - other.extra)
  const change = (extra: number) => {
    setTyped(undefined)
    onChange({ ...chip, extra: Math.min(most, Math.max(0, Math.floor(extra))) })
  }
  return (
    <li className="pimal-hand">
      <div className="pimal-hand-head">
        <span>
          <strong>{s.chip(number)}</strong> {s.chipOn(target)} ({s.odds(odds)})
        </span>
        <button type="button" className="link-button" onClick={() => onChange(FREE)}>
          {s.remove}
        </button>
      </div>
      {score > 0 && (
        <>
          <span className="muted">{s.extraHelp(formatNumber(most - chip.extra))}</span>
          <div className="pimal-extra">
            <button type="button" onClick={() => change(0)}>
              {s.none}
            </button>
            <button type="button" aria-label="−1" onClick={() => change(chip.extra - 1)}>
              −
            </button>
            <input
              inputMode="numeric"
              aria-label={s.extraLabel(number)}
              value={typed ?? String(chip.extra)}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '')
                setTyped(digits)
                // Saved at once, so that "Fertig" can't miss it.
                onChange({ ...chip, extra: Math.min(most, Number(digits)) })
              }}
              onBlur={() => setTyped(undefined)}
            />
            <button type="button" aria-label="+1" onClick={() => change(chip.extra + 1)}>
              +
            </button>
            <button type="button" onClick={() => change(most)}>
              {s.all}
            </button>
          </div>
        </>
      )}
      <span className="muted">
        {s.chipPays(
          formatNumber((1 + chip.extra) * odds),
          chip.extra > 0 ? s.loss(formatNumber(chip.extra)) : s.noLoss,
        )}
      </span>
    </li>
  )
}

export function Betting(props: PhaseProps) {
  const { snapshot, players, userId, nameOf, playerOf, actions, reload } = props
  const { game, bets, scores } = snapshot
  const score = scores[userId] ?? 0
  const locked = game.done_ids.includes(userId)
  // The chips on this phone lead; every change is saved right away, in order.
  const [hand, setHand] = useState<Hand>(() => handFrom(bets, userId))
  const latest = useRef(hand)
  const saves = useRef<Promise<unknown>>(Promise.resolve())
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState('')

  function queue(action: () => Promise<unknown>) {
    const result = saves.current.then(action)
    saves.current = result.catch(async (e: unknown) => {
      if ((e as { message?: string } | null)?.message !== 'wrong_phase') setError(errorText(e))
      // Back to what the database has.
      await reload()
    })
    return saves.current.then(reload)
  }

  function change(next: Hand) {
    setError('')
    latest.current = next
    setHand(next)
    void queue(() => actions.bet(next))
  }

  function finish() {
    setError('')
    setFinishing(true)
    void queue(async () => {
      await actions.bet(latest.current)
      await actions.lock()
    }).finally(() => setFinishing(false))
  }

  function place(slot: number) {
    const [first, second] = latest.current
    if (first.slot === null) change([{ slot, extra: 0 }, second])
    else if (second.slot === null) change([first, { slot, extra: 0 }])
  }

  const both = hand.every((c) => c.slot !== null)
  // Everyone else's chips come from the database, one's own from this phone.
  const shown: Bet[] = locked
    ? bets
    : [
        ...bets.filter((b) => b.player_id !== userId),
        ...hand.flatMap((c, i): Bet[] =>
          c.slot === null
            ? []
            : [{ player_id: userId, chip: i === 0 ? 1 : 2, slot: c.slot, extra: c.extra }],
        ),
      ]

  return (
    <>
      <section className="card stack">
        <h2>{s.boardTitle}</h2>
        {!locked && <p className="muted">{s.betHelp}</p>}
        <Board
          slots={game.slots}
          unit={game.unit}
          bets={shown}
          playerOf={playerOf}
          nameOf={nameOf}
          onPlace={locked ? undefined : { disabled: both || finishing, place }}
        />
      </section>

      {locked ? (
        <Waiting icon="🪙">{s.locked}</Waiting>
      ) : (
        <section className="card stack">
          <h2>{s.yourChips}</h2>
          <ul className="pimal-hands">
            {([0, 1] as const).map((i) => {
              const chip = hand[i]
              return (
                <ChipRow
                  key={i}
                  index={i}
                  chip={chip}
                  other={hand[i === 0 ? 1 : 0]}
                  score={score}
                  target={chip.slot === null ? '' : slotName(game.slots, chip.slot, game.unit)}
                  odds={chip.slot === null ? 0 : slotOdds(game.slots, chip.slot)}
                  onChange={(next) => {
                    const [first, second] = latest.current
                    change(i === 0 ? [next, second] : [first, next])
                  }}
                />
              )
            })}
          </ul>
          <button type="button" className="button" disabled={!both || finishing} onClick={finish}>
            {s.done}
          </button>
          {!both && <p className="muted center">{s.placeBoth}</p>}
          <ErrorMessage>{error}</ErrorMessage>
        </section>
      )}

      <section className="card center">
        <p className="muted">{s.waitingForBets}</p>
        <AvatarProgress ids={players.map((p) => p.user_id)} doneIds={game.done_ids} playerOf={playerOf} />
      </section>
    </>
  )
}
