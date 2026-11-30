import type { Clue, Guess, Snapshot } from './api'
import { s } from './strings.de'

/** Every turn so far, newest first: the clue and what was guessed on it. */
export function History({
  snapshot: { game, clues, guesses },
  nameOf,
}: {
  snapshot: Snapshot
  nameOf: (id: string) => string
}) {
  const last = guesses.filter((g) => g.turn_no === null)
  if (clues.length === 0 && last.length === 0) return null

  const list = (items: Guess[], withName: boolean) => (
    <span className="doppel-guesses">
      {items.length === 0 && <span className="muted">{s.noGuessYet}</span>}
      {items.map((g) => (
        <span key={g.seq} className={`doppel-chip result-${g.result}`}>
          {withName && `${nameOf(g.user_id)}: `}
          {game.words[g.position - 1]}
          <span className="visually-hidden">, {s.results[g.result]}</span>
        </span>
      ))}
    </span>
  )
  const text = (clue: Clue) =>
    clue.word === null ? s.spokenShort : s.typed(clue.word, clue.number!)

  return (
    <section className="card stack doppel-history">
      <h2>{s.history}</h2>
      <ol>
        {last.length > 0 && (
          <li>
            <strong>{s.suddenDeath}</strong>
            {list(last, true)}
          </li>
        )}
        {[...clues].reverse().map((clue) => (
          <li key={clue.turn_no}>
            <span>
              <span className="muted">
                {s.turnNo(clue.turn_no)} · {nameOf(clue.giver)}:{' '}
              </span>
              <strong>{text(clue)}</strong>
            </span>
            {list(guesses.filter((g) => g.turn_no === clue.turn_no), false)}
          </li>
        ))}
      </ol>
    </section>
  )
}
