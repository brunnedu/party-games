import { useState } from 'react'
import { roomApi } from '../../core/room/api'
import { quizbrettApi, type Team } from './api'
import {
  AnswerCards,
  BoardGrid,
  Final,
  QuestionText,
  Scoreboard,
  SolutionLine,
  Timer,
  fieldsLeft,
  fmt,
  type ViewProps,
} from './parts'
import { parseNumber } from './scoring'
import { s } from './strings.de'

/** A team's phone: the board when it is their turn, and the answer sheet. */
export function TeamPhone(props: ViewProps & { team: Team }) {
  const { game, team, act, actions, roomId, isHost, busy } = props
  const q = game.question
  const myTurn = game.turn === team

  return (
    <div className="qb-team-phone stack">
      <Scoreboard game={game} mine={team} />

      {game.phase === 'board' && (
        <section className="card stack">
          <p className="qb-hint">
            {myTurn ? s.yourTurn : s.notYourTurn(game.names[game.turn])}
          </p>
          <BoardGrid
            game={game}
            onPick={myTurn ? (c, r) => act(() => actions.pick(c, r)) : undefined}
          />
          <p className="muted">{s.fieldsLeft(fieldsLeft(game))}</p>
        </section>
      )}

      {game.phase === 'question' && q && (
        <section className="card stack">
          <QuestionText game={game} />
          <Timer game={game} />
          {q.type === 'challenge' ? (
            <p className="muted">{s.challengeNoAnswer}</p>
          ) : (
            <AnswerForm
              key={game.step}
              game={game}
              team={team}
              busy={busy}
              onSubmit={(text) => act(() => actions.answer(team, text))}
            />
          )}
        </section>
      )}

      {(game.phase === 'uncovered' || game.phase === 'solution') && q && (
        <section className="card stack">
          <QuestionText game={game} />
          <AnswerCards game={game} />
          {game.phase === 'solution' ? (
            <SolutionLine game={game} />
          ) : (
            <p className="muted">{s.waitForUncover}</p>
          )}
        </section>
      )}

      {game.phase === 'over' && (
        <section className="card">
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
        </section>
      )}
    </div>
  )
}

function AnswerForm({
  game,
  team,
  busy,
  onSubmit,
}: {
  game: ViewProps['game']
  team: Team
  busy: boolean
  onSubmit: (text: string) => void
}) {
  const q = game.question!
  const saved = game.answers[String(team)] ?? ''
  const [draft, setDraft] = useState(saved)
  const estimate = q.type === 'estimate'
  const number = estimate ? parseNumber(draft) : null
  const changed = draft.trim() !== saved
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(draft.trim())
      }}
    >
      <label className="stack">
        <span>{estimate ? s.answerNumber : s.yourAnswer}</span>
        <input
          type="text"
          value={draft}
          maxLength={200}
          inputMode={estimate ? 'decimal' : 'text'}
          enterKeyHint="send"
          autoComplete="off"
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      {estimate && draft.trim() !== '' && (
        <p className="muted">{number === null ? s.notANumber : s.understoodAs(fmt(number))}</p>
      )}
      <button type="submit" className="button" disabled={busy || !changed}>
        {saved ? s.changeAnswer : s.submitAnswer}
      </button>
      <p className="muted">{saved ? s.answerSaved : s.answerNone}</p>
    </form>
  )
}
