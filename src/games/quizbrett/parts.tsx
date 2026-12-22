import { useEffect, useState, type ReactNode } from 'react'
import type { Game, Snapshot, Team } from './api'
import { formatNumber, parseNumber, scoreEstimate, type EstimateResult } from './scoring'
import { s } from './strings.de'

/** What the screens of one role get. */
export interface ViewProps {
  snapshot: Snapshot
  game: Game
  busy: boolean
  /** Runs one action; its error shows at the bottom of the game. */
  act: (action: () => Promise<unknown>) => void
  actions: import('./api').Actions
  roomId: string
  isHost: boolean
}

export const fmt = formatNumber

// ---- The clock ---------------------------------------------------------------

/**
 * Milliseconds left. The database says how much was left when the snapshot was
 * made; from then on this device counts down by itself.
 */
export function useCountdown(timer: Game['timer']): number {
  const [received, setReceived] = useState(() => ({ timer, at: Date.now() }))
  const [now, setNow] = useState(() => Date.now())
  // The moment of arrival is read from the clock, not from `now`: that only
  // ticks while the timer runs, so after a pause it is stale, and a timer that
  // starts would jump down by the length of the pause until the next snapshot.
  if (received.timer !== timer) setReceived({ timer, at: Date.now() })
  useEffect(() => {
    if (!timer.running) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer])
  const elapsed = timer.running ? Math.max(0, now - received.at) : 0
  return Math.max(0, timer.left_ms - elapsed)
}

export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export function Timer({ game, big }: { game: Game; big?: boolean }) {
  const left = useCountdown(game.timer)
  const over = left <= 0 && game.phase === 'question'
  const low = left > 0 && left <= 10_000 && game.timer.running
  return (
    <div
      className={`qb-timer${big ? ' big' : ''}${low ? ' low' : ''}${over ? ' over' : ''}`}
      role="timer"
      aria-live="off"
    >
      <span className="qb-timer-digits">{clock(left)}</span>
      {over && <span className="qb-timer-up">{s.timeUp}</span>}
    </div>
  )
}

// ---- Scores ------------------------------------------------------------------

export function Scoreboard({ game, mine, big }: { game: Game; mine?: Team | null; big?: boolean }) {
  return (
    <div className={`qb-scores${big ? ' big' : ''}`}>
      {([0, 1] as const).map((team) => (
        <div
          key={team}
          className={`qb-team t${team}${game.turn === team && game.phase !== 'over' ? ' turn' : ''}`}
        >
          <span className="qb-team-name">
            {game.names[team]}
            {mine === team && <span className="qb-me"> (ihr)</span>}
          </span>
          <span className="qb-team-score">{fmt(game.scores[team])}</span>
          {game.turn === team && game.phase === 'board' && (
            <span className="qb-turn">{s.turnOf(game.names[team])}</span>
          )}
        </div>
      ))}
    </div>
  )
}

// ---- The board ---------------------------------------------------------------

export function BoardGrid({
  game,
  onPick,
  big,
}: {
  game: Game
  /** Makes the open fields buttons. */
  onPick?: (c: number, r: number) => void
  big?: boolean
}) {
  const played = new Set(game.played)
  return (
    <div
      className={`qb-board${big ? ' big' : ''}`}
      style={{ gridTemplateColumns: `repeat(${game.categories.length}, minmax(0, 1fr))` }}
    >
      {game.categories.map((name, c) => (
        <div key={`h${c}`} className="qb-cat">
          {name}
        </div>
      ))}
      {game.points.map((points, r) =>
        game.categories.map((name, c) => {
          const done = played.has(`${c}-${r}`)
          return (
            <button
              key={`${c}-${r}`}
              type="button"
              className={`qb-cell${done ? ' done' : ''}`}
              disabled={done || !onPick}
              aria-label={done ? `${name} ${fmt(points)}, ${s.played}` : s.pickField(name, fmt(points))}
              onClick={() => onPick?.(c, r)}
            >
              {done ? '' : fmt(points)}
            </button>
          )
        }),
      )}
    </div>
  )
}

export function fieldsLeft(game: Game): number {
  return game.categories.length * game.points.length - game.played.length
}

// ---- A question ----------------------------------------------------------------

export function QuestionText({ game, big }: { game: Game; big?: boolean }) {
  const q = game.question
  if (!q) return null
  return (
    <div className={`qb-question${big ? ' big' : ''}`}>
      <p className="qb-question-head">
        <strong>{q.category}</strong> · {s.forPoints(fmt(q.points))} · {s.typeLabel[q.type]}
      </p>
      <p className="qb-question-text">{q.text}</p>
      {q.type === 'estimate' && q.unit && <p className="qb-unit">({q.unit})</p>}
      <p className="qb-rule">
        {q.type === 'estimate' ? s.ruleEstimate : q.type === 'challenge' ? s.ruleChallenge : s.ruleText}
      </p>
    </div>
  )
}

/** The number a team wrote, if it is one. */
export function answerNumber(game: Game, team: Team): number | null {
  const text = game.answers[String(team)]
  return text === undefined ? null : parseNumber(text)
}

/** How an estimate question is scored, once both numbers and the solution are known. */
export function estimateResult(game: Game): EstimateResult | null {
  const q = game.question
  if (!q || q.type !== 'estimate' || typeof q.answer !== 'number' || q.tolerance === null) {
    return null
  }
  return scoreEstimate(q.points, q.picker, q.tolerance, q.answer, [
    answerNumber(game, 0),
    answerNumber(game, 1),
  ])
}

export function AnswerCards({ game, big }: { game: Game; big?: boolean }) {
  const q = game.question
  if (!q || q.type === 'challenge') return null
  return (
    <div className={`qb-answers${big ? ' big' : ''}`}>
      {([0, 1] as const).map((team) => {
        const text = game.answers[String(team)]
        return (
          <div key={team} className={`qb-answer t${team}`}>
            <span className="qb-answer-team">{game.names[team]}</span>
            <span className="qb-answer-text">{text ?? s.noAnswer}</span>
          </div>
        )
      })}
    </div>
  )
}

export function SolutionLine({ game, big }: { game: Game; big?: boolean }) {
  const q = game.question
  if (!q || q.answer === null) return null
  const text = typeof q.answer === 'number' ? fmt(q.answer) : q.answer
  return (
    <div className={`qb-solution${big ? ' big' : ''}`}>
      <span className="qb-solution-label">{s.solution}</span>
      <span className="qb-solution-text">
        {text}
        {q.type === 'estimate' && q.unit ? ` ${q.unit}` : ''}
      </span>
      {q.type === 'estimate' && q.tolerance !== null && (
        <span className="qb-tolerance">
          {s.toleranceLine(fmt(q.tolerance), q.unit ?? undefined)}
        </span>
      )}
    </div>
  )
}

// ---- The end -------------------------------------------------------------------

/** Points per team and category, from the judged fields. */
export function categoryPoints(game: Game): [number, number][] {
  const rows = game.categories.map((): [number, number] => [0, 0])
  for (const h of game.history) {
    if (h.kind === 'judge' && h.c !== null && Array.isArray(h.delta)) {
      rows[h.c]![0] += h.delta[0]
      rows[h.c]![1] += h.delta[1]
    }
  }
  return rows
}

export function Final({ game, children }: { game: Game; children?: ReactNode }) {
  const [a, b] = game.scores
  const rows = categoryPoints(game)
  return (
    <div className="qb-final">
      <h2>{s.gameOver}</h2>
      <p className="qb-winner">
        {a === b ? s.draw : s.winner(game.names[a > b ? 0 : 1])}
      </p>
      <table className="qb-table">
        <caption>{s.perCategory}</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">{game.names[0]}</th>
            <th scope="col">{game.names[1]}</th>
          </tr>
        </thead>
        <tbody>
          {game.categories.map((name, c) => (
            <tr key={name + c}>
              <th scope="row">{name}</th>
              <td>{fmt(rows[c]![0])}</td>
              <td>{fmt(rows[c]![1])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </div>
  )
}
