import type { Round } from './api'
import { Scoop } from './Scoop'
import { s } from './strings.de'
import { revealRows } from './table'
import type { Topic } from './topics'

/** The subject's order from first to last, with the guessed place beside each. */
export function Reveal({
  topic,
  round,
  mine,
  partner,
}: {
  topic: Topic
  round: Round
  /** Whether it is the viewer's taste. */
  mine: boolean
  partner: string
}) {
  const guessLabel = mine ? s.guessOf(partner) : s.yourGuess
  return (
    <section className="card gs-reveal">
      <h2>{topic.title}</h2>
      <div className="gs-columns muted">
        <span>{mine ? s.tasteOfYou : s.tasteOf(partner)}</span>
        <span>{guessLabel}</span>
      </div>
      <ol>
        {revealRows(round).map(({ thing, place, guessed, hit }) => (
          <li key={thing} className={hit}>
            <Scoop place={place} />
            <span className="gs-label">
              <span className="visually-hidden">{s.place(place)}: </span>
              {topic.things[thing]}
            </span>
            <span className="gs-guess">
              <span className="visually-hidden">{guessLabel}: </span>
              <strong>{s.place(guessed)}</strong>
              {hit !== 'far' && (
                <span className="gs-hit">
                  <span aria-hidden>{s.hitSign[hit]} </span>
                  {s.hit[hit]}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <p className="gs-points center">{s.roundPoints(round.points)}</p>
      <p className="muted center gs-legend">{s.legend}</p>
    </section>
  )
}
