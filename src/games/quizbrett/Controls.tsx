import { useEffect, useState } from 'react'
import type { Team } from './api'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import {
  AnswerCards,
  BoardGrid,
  estimateResult,
  fmt,
  QuestionText,
  SolutionLine,
  Timer,
  fieldsLeft,
  type ViewProps,
} from './parts'
import { scoreChallenge, scoreText, type Grade, type Pair } from './scoring'
import { s } from './strings.de'

/**
 * Everything that runs the game. The gamemaster has it on their own device;
 * without a gamemaster, the screen has it below the board.
 */
export function Controls(props: ViewProps & { withBoard?: boolean }) {
  const { game, act, actions, busy } = props
  const confirm = useConfirm(String(game.step))
  const phase = game.phase
  const q = game.question

  // Space starts and pauses the clock, Enter goes to the next reveal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && /^(input|textarea|select|button|a)$/i.test(target.tagName)) return
      if (e.key === ' ' && phase === 'question') {
        e.preventDefault()
        act(() => actions.timer(game.timer.running ? 'pause' : 'start'))
      } else if (e.key === 'Enter') {
        if (phase === 'question') {
          act(() => (q?.type === 'challenge' ? actions.solution() : actions.uncover()))
        } else if (phase === 'uncovered') act(() => actions.solution())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, q?.type, game.timer.running, act, actions])

  return (
    <div className="qb-controls stack">
      {phase === 'board' && (
        <>
          <p className="qb-hint">{s.gmPick(game.names[game.turn])}</p>
          {!props.withBoard && (
            <BoardGrid game={game} onPick={(c, r) => act(() => actions.pick(c, r))} />
          )}
        </>
      )}

      {phase === 'question' && q && (
        <>
          <div className="qb-row">
            {!props.withBoard && <Timer game={game} />}
            <div className="qb-buttons">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => act(() => actions.timer(game.timer.running ? 'pause' : 'start'))}
              >
                {game.timer.running ? s.timerPause : s.timerStart}
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => act(() => actions.timer('add'))}
              >
                {s.timerAdd}
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => act(() => actions.timer('reset'))}
              >
                {s.timerReset}
              </button>
            </div>
          </div>
          <div className="qb-buttons">
            {q.type === 'challenge' ? (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => act(() => actions.solution())}
              >
                {s.showSolution}
              </button>
            ) : (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => act(() => actions.uncover())}
              >
                {s.uncover}
              </button>
            )}
          </div>
        </>
      )}

      {phase === 'uncovered' && (
        <div className="qb-buttons">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => act(() => actions.solution())}
          >
            {s.showSolution}
          </button>
        </div>
      )}

      {phase === 'solution' && (
        <Judge key={game.step} {...props} />
      )}

      {(phase === 'question' || phase === 'uncovered' || phase === 'solution') && (
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() => confirm.ask(s.confirmCancel, () => act(() => actions.cancel()))}
        >
          {s.cancelQuestion}
        </button>
      )}

      <Tools {...props} />
      {confirm.dialog}
    </div>
  )
}

/** The gamemaster's view of the open question: text, solution, note and answers. */
export function QuestionPanel(props: ViewProps) {
  const { game } = props
  const q = game.question
  if (!q) return null
  return (
    <section className="card stack qb-gm-question">
      <QuestionText game={game} />
      <SolutionLine game={{ ...game, question: q }} />
      {q.note && (
        <p className="qb-note">
          <strong>{s.gmNote}:</strong> {q.note}
        </p>
      )}
      {q.type !== 'challenge' && (
        <>
          <h3>{s.gmAnswers}</h3>
          <AnswerCards game={game} />
          <p className="muted">
            {([0, 1] as const)
              .map((t) =>
                game.submitted[t] ? s.teamHasAnswered(game.names[t]) : s.teamHasNotAnswered(game.names[t]),
              )
              .join(' · ')}
          </p>
        </>
      )}
    </section>
  )
}

function Judge({ game, act, actions, busy }: ViewProps) {
  const q = game.question!
  const picker = q.picker
  const [right, setRight] = useState<[boolean, boolean]>([false, false])
  const [grades, setGrades] = useState<[Grade, Grade]>(['none', 'none'])
  const estimate = estimateResult(game)

  let deltas: Pair = [0, 0]
  if (q.type === 'text') deltas = scoreText(q.points, picker, right)
  else if (q.type === 'challenge') deltas = scoreChallenge(q.points, grades)
  else if (estimate) deltas = estimate.deltas

  const names = game.names
  return (
    <section className="qb-judge stack">
      <h3>{s.judgeTitle}</h3>
      {q.type === 'text' &&
        ([0, 1] as const).map((team) => (
          <div key={team} className="qb-judge-row">
            <span>
              {names[team]}
              {team === picker ? ' ★' : ''}
            </span>
            <div className="qb-buttons">
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  className="button secondary"
                  aria-pressed={right[team] === value}
                  onClick={() =>
                    setRight((r) => (team === 0 ? [value, r[1]] : [r[0], value]))
                  }
                >
                  {value ? s.right : s.wrong}
                </button>
              ))}
            </div>
          </div>
        ))}
      {q.type === 'challenge' &&
        ([0, 1] as const).map((team) => (
          <div key={team} className="qb-judge-row">
            <span>{names[team]}</span>
            <div className="qb-buttons">
              {(['none', 'half', 'full'] as const).map((grade) => (
                <button
                  key={grade}
                  type="button"
                  className="button secondary"
                  aria-pressed={grades[team] === grade}
                  onClick={() =>
                    setGrades((g) => (team === 0 ? [grade, g[1]] : [g[0], grade]))
                  }
                >
                  {grade === 'none' ? s.gradeNone : grade === 'half' ? s.gradeHalf : s.gradeFull}
                </button>
              ))}
            </div>
          </div>
        ))}
      {q.type === 'estimate' && estimate && (
        <div className="stack">
          <p className="muted">{s.estimateAuto}</p>
          {([0, 1] as const).map((team) => (
            <p key={team}>
              <strong>{names[team]}:</strong> {game.answers[String(team)] ?? s.noAnswer}
              {estimate.distances[team] !== null && (
                <> — {s.distance(fmt(estimate.distances[team]!))}</>
              )}
            </p>
          ))}
          <p className="muted">
            {
              {
                both: s.ruleBoth,
                one: s.ruleOne,
                none: s.ruleNone,
                nobody: s.ruleNobody,
              }[estimate.rule]
            }
          </p>
        </div>
      )}
      <p className="qb-preview">
        {names[0]}: <strong>+{fmt(deltas[0])}</strong> · {names[1]}: <strong>+{fmt(deltas[1])}</strong>
      </p>
      <button
        type="button"
        className="button"
        disabled={busy}
        onClick={() => act(() => actions.judge(deltas))}
      >
        {s.confirmJudge}
      </button>
    </section>
  )
}

/** Undo, corrections and repairs. */
function Tools({ game, act, actions, busy }: ViewProps) {
  const canUndo = (game.phase === 'board' || game.phase === 'over') && game.history.length > 0
  const [pick, setPick] = useState<[number, number]>([0, 0])
  const played = game.played.includes(`${pick[0]}-${pick[1]}`)
  return (
    <details className="qb-tools">
      <summary>{s.toolsTitle}</summary>
      <div className="stack">
        <div className="qb-buttons">
          <button
            type="button"
            className="button secondary"
            disabled={busy || !canUndo}
            onClick={() => act(() => actions.undo())}
          >
            {s.undo}
          </button>
        </div>
        <p className="muted">{canUndo ? s.undoHelp : s.nothingToUndo}</p>
        <h4>{s.adjust}</h4>
        {([0, 1] as const).map((team: Team) => (
          <div key={team} className="qb-judge-row">
            <span>
              {game.names[team]}: <strong>{fmt(game.scores[team])}</strong>
            </span>
            <div className="qb-buttons">
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                aria-label={`${game.names[team]} −50`}
                onClick={() => act(() => actions.adjust(team, -50))}
              >
                −50
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                aria-label={`${game.names[team]} +50`}
                onClick={() => act(() => actions.adjust(team, 50))}
              >
                +50
              </button>
            </div>
          </div>
        ))}
        {(game.phase === 'board' || game.phase === 'over') && (
          <>
            <h4>{s.fieldTools}</h4>
            <div className="qb-judge-row">
              <select
                value={pick[0]}
                aria-label="Kategorie"
                onChange={(e) => setPick([Number(e.target.value), pick[1]])}
              >
                {game.categories.map((name, c) => (
                  <option key={name + c} value={c}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={pick[1]}
                aria-label="Stufe"
                onChange={(e) => setPick([pick[0], Number(e.target.value)])}
              >
                {game.points.map((p, r) => (
                  <option key={p} value={r}>
                    {fmt(p)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => act(() => actions.mark(pick[0], pick[1], !played))}
              >
                {played ? s.markOpen : s.markPlayed}
              </button>
            </div>
            <p className="muted">{s.fieldsLeft(fieldsLeft(game))}</p>
          </>
        )}
      </div>
    </details>
  )
}
