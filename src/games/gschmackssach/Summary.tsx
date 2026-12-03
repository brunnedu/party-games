import type { Round } from './api'
import { s } from './strings.de'
import { highlights, totalPoints } from './table'
import { findTopic } from './topics'

/** The total, and the rounds they read each other best and worst. */
export function Summary({
  rounds,
  leftEarly,
  userId,
  partner,
}: {
  rounds: Round[]
  leftEarly: boolean
  userId: string
  partner: string
}) {
  const { best, worst } = highlights(rounds)
  const card = (title: string, round: Round) => (
    <section className="card gs-highlight">
      <p className="muted">{title}</p>
      <strong>{findTopic(round.topic_id)?.title}</strong>
      <p className="muted">
        {s.aboutRound(
          round.round_no,
          round.subject_id === userId ? null : partner,
          round.points,
        )}
      </p>
    </section>
  )

  return (
    <>
      <section className="card center stack">
        <p className="result-headline">{leftEarly ? s.endedEarly : s.over}</p>
        {rounds.length > 0 && (
          <p className="gs-total">{s.total(totalPoints(rounds), rounds.length * 10)}</p>
        )}
      </section>
      {best && card(worst || rounds.length === 1 ? s.best : s.allEqual, best)}
      {worst && card(s.worst, worst)}
    </>
  )
}
