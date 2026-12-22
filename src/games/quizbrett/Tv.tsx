import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { roomApi } from '../../core/room/api'
import { Controls } from './Controls'
import { quizbrettApi } from './api'
import {
  AnswerCards,
  BoardGrid,
  Final,
  QuestionText,
  SolutionLine,
  Timer,
  estimateResult,
  fieldsLeft,
  fmt,
  useCountdown,
  Scoreboard,
  type ViewProps,
} from './parts'
import { isMuted, playBad, playGood, playTimeUp, setMuted } from './sound'
import { s } from './strings.de'

/** The big screen: only what everyone may see, until the solution is shown. */
export function Tv(props: ViewProps & { hasGm: boolean; onChangeRole: () => void }) {
  const { game, hasGm, act, actions, roomId, isHost, busy } = props
  const q = game.question
  const [muted, setMutedState] = useState(isMuted)

  // Sounds: the end of the time, and points or none for a judged field.
  const left = useCountdown(game.timer)
  const timeUpFor = useRef(-1)
  useEffect(() => {
    if (game.phase === 'question' && game.timer.running && left <= 0 && timeUpFor.current !== game.step) {
      timeUpFor.current = game.step
      playTimeUp()
    }
  }, [left, game.phase, game.timer.running, game.step])
  const before = useRef<{ scores: [number, number]; phase: string } | null>(null)
  useEffect(() => {
    const prev = before.current
    before.current = { scores: game.scores, phase: game.phase }
    if (!prev || prev.phase !== 'solution' || (game.phase !== 'board' && game.phase !== 'over')) return
    const gained = game.scores[0] > prev.scores[0] || game.scores[1] > prev.scores[1]
    if (gained) playGood()
    else if (game.scores[0] === prev.scores[0] && game.scores[1] === prev.scores[1]) playBad()
  }, [game.scores, game.phase])

  const estimate = game.phase === 'solution' ? estimateResult(game) : null

  // The screen never scrolls: when a long question or answer does not fit, all
  // the big type shrinks (through --fit) until it does.
  const main = useRef<HTMLElement>(null)
  const content = JSON.stringify([game.phase, game.step, game.answers, q?.text, q?.answer])
  useLayoutEffect(() => {
    const el = main.current
    if (!el) return
    const fit = () => {
      let scale = 1
      el.style.setProperty('--fit', '1')
      while (el.scrollHeight > el.clientHeight + 1 && scale > 0.25) {
        scale *= 0.92
        el.style.setProperty('--fit', String(scale))
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [content, hasGm])

  return (
    <div className={`qb-tv${game.phase === 'board' || game.phase === 'over' ? '' : ' compact'}`}>
      <header className="qb-tv-head">
        <h1>{game.title}</h1>
        <Scoreboard game={game} big />
      </header>

      <main className="qb-tv-main" ref={main}>
        {game.phase === 'board' && (
          <>
            <BoardGrid
              game={game}
              big
              onPick={hasGm ? undefined : (c, r) => act(() => actions.pick(c, r))}
            />
            <p className="qb-hint big">
              {s.turnOf(game.names[game.turn])} · {s.fieldsLeft(fieldsLeft(game))}
            </p>
          </>
        )}

        {game.phase === 'question' && q && (
          <>
            <QuestionText game={game} big />
            <Timer game={game} big />
            {q.type !== 'challenge' && (
              <p className="qb-hint big">
                {([0, 1] as const)
                  .map((t) =>
                    game.submitted[t]
                      ? s.teamHasAnswered(game.names[t])
                      : s.teamHasNotAnswered(game.names[t]),
                  )
                  .join(' · ')}
              </p>
            )}
          </>
        )}

        {(game.phase === 'uncovered' || game.phase === 'solution') && q && (
          <>
            <QuestionText game={game} big />
            <AnswerCards game={game} big />
            {game.phase === 'solution' && <SolutionLine game={game} big />}
            {estimate && estimate.rule !== 'nobody' && (
              <p className="qb-hint big">
                {game.names[0]}: +{fmt(estimate.deltas[0])} · {game.names[1]}: +
                {fmt(estimate.deltas[1])}
              </p>
            )}
          </>
        )}

        {game.phase === 'over' && (
          <Final game={game}>
            {isHost && (
              <div className="qb-buttons">
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => act(() => quizbrettApi.start(roomId))}
                >
                  {s.playAgain}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => act(() => roomApi.returnToLobby(roomId))}
                >
                  {s.backToLobby}
                </button>
              </div>
            )}
          </Final>
        )}
      </main>

      {!hasGm && (
        <footer className="qb-tv-controls">
          <Controls {...props} withBoard />
        </footer>
      )}

      <div className="qb-tv-corner">
        <button
          type="button"
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
        >
          {muted ? s.unmute : s.mute}
        </button>
        <button type="button" onClick={props.onChangeRole}>
          {s.changeRole}
        </button>
      </div>
    </div>
  )
}
