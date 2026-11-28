// The two screens of a game: a running round, and the time between rounds.
import { useState, type FormEvent } from 'react'
import type { Player, Room } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { Confetti } from '../../core/ui/Confetti'
import type { Confirmation } from '../../core/ui/ConfirmDialog'
import { InviteBanner } from '../../core/ui/Invite'
import { useHold } from '../../core/ui/useHold'
import type { HistoryRound, Reveal, Snapshot, StepActions } from './api'
import { DeckPicker } from './DeckPicker'
import type { DeckChoice } from './questions'
import { s } from './strings.de'

export interface PhaseProps {
  snapshot: Snapshot
  room: Room
  players: Player[]
  userId: string
  nameOf: (id: string) => string
  playerOf: (id: string) => Player | undefined
  isHost: boolean
  actions: StepActions
  busy: boolean
  run: (action: () => Promise<unknown>) => void
  /** Asks first; the question closes if the round moves on. */
  confirmThen: (question: Confirmation, action: () => Promise<unknown>) => void
  browse: () => void
}

/** The question with the two ends of its scale. */
function QuestionCard({
  question,
  from,
  to,
}: {
  question: string | null
  from: string | null
  to: string | null
}) {
  return (
    <section className="card center secret">
      <p className={question ? 'zaeh-question' : 'muted'}>{question ?? s.ownQuestionNoText}</p>
      {from && to && (
        <div className="zaeh-scale">
          <span>
            <strong>1</strong>
            {from}
          </span>
          <span>
            <strong>10</strong>
            {to}
          </span>
        </div>
      )}
    </section>
  )
}

function OwnNumber({ number }: { number: number }) {
  const { held, holdProps } = useHold()
  return (
    <button type="button" className="card center hold-button zaeh-number" {...holdProps}>
      <span className="muted">{held ? s.yourNumber : s.holdForNumber}</span>
      <strong aria-live="polite">{held ? number : '?'}</strong>
    </button>
  )
}

/** The revealed numbers in the order the captain picked them. */
function RevealTrack({
  reveals,
  nameOf,
}: {
  reveals: readonly Reveal[]
  nameOf: (id: string) => string
}) {
  return (
    <ol className="zaeh-track">
      {reveals.map((r) => (
        <li key={r.player_id} className={r.mistake ? 'mistake' : undefined}>
          <strong>{r.number}</strong>
          <span role="img" aria-label={r.mistake ? s.mistake : s.correct}>
            {r.mistake ? '💩' : '🦄'}
          </span>
          <small>{nameOf(r.player_id)}</small>
        </li>
      ))}
    </ol>
  )
}

function AnswerForm({
  saved,
  actions,
  busy,
  run,
}: { saved: string } & Pick<PhaseProps, 'actions' | 'busy' | 'run'>) {
  const [text, setText] = useState(saved)
  const changed = text.trim() !== saved

  function submit(e: FormEvent) {
    e.preventDefault()
    if (changed) run(() => actions.answer(text))
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <label>
        {s.answerLabel}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={100}
          placeholder={s.answerPlaceholder}
          autoComplete="off"
          enterKeyHint="send"
        />
      </label>
      {saved && !changed && <p className="muted">{s.answerShown}</p>}
      <button className="button secondary" disabled={busy || !changed}>
        {!saved ? s.showAll : text.trim() ? s.changeAnswer : s.removeAnswer}
      </button>
    </form>
  )
}

export function Round(props: PhaseProps) {
  const { snapshot, userId, nameOf, playerOf, actions, busy, run, confirmThen, browse } = props
  const { game, own_number } = snapshot
  const isCaptain = game.captain_id === userId
  const plays = game.player_ids.includes(userId)
  const started = game.reveals.length > 0
  const captain = game.captain_id ?? ''

  return (
    <>
      <QuestionCard question={game.question} from={game.scale_from} to={game.scale_to} />
      {plays && own_number !== null ? (
        <OwnNumber number={own_number} />
      ) : (
        <p className="muted center">{s.noNumber}</p>
      )}

      {started && (
        <section className="card center" aria-live="polite">
          <h2>{s.revealedTitle}</h2>
          <RevealTrack reveals={game.reveals} nameOf={nameOf} />
        </section>
      )}

      <section className="card stack">
        <h2>{s.orderTitle}</h2>
        <p className="muted">{isCaptain ? s.captainStarts : s.playersAnswer(nameOf(captain))}</p>
        <ol className="seat-list zaeh-order">
          {game.player_ids.map((id, i) => {
            const revealed = game.reveals.find((r) => r.player_id === id)
            const answer = game.answers[id]
            return (
              <li key={id} className={id === userId ? 'me' : undefined}>
                <span className="muted">{i + 1}.</span>
                <Avatar player={playerOf(id)} small />
                <span className="zaeh-player">
                  <span className="player-name">{nameOf(id)}</span>
                  {answer && <span className="zaeh-answer">«{answer}»</span>}
                </span>
                {id === captain && <span className="tag">{s.captainTag}</span>}
                {revealed ? (
                  <strong className="zaeh-revealed">{revealed.number}</strong>
                ) : (
                  isCaptain && (
                    <button
                      type="button"
                      className="zaeh-reveal"
                      disabled={busy}
                      aria-label={`${s.reveal}: ${nameOf(id)}`}
                      onClick={() => {
                        // Fixed now, so that the confirmed tap can't count twice.
                        const position = game.reveals.length
                        confirmThen(s.confirmReveal(nameOf(id), id === userId), () =>
                          actions.reveal(id, position),
                        )
                      }}
                    >
                      {s.reveal}
                    </button>
                  )
                )}
              </li>
            )
          })}
        </ol>
      </section>

      {plays && !started && (
        <AnswerForm saved={game.answers[userId] ?? ''} actions={actions} busy={busy} run={run} />
      )}

      <button type="button" className="button secondary" onClick={browse}>
        {s.browse}
      </button>
      {isCaptain && !started && (
        <button
          type="button"
          className="link-button"
          disabled={busy}
          onClick={() => confirmThen(s.confirmCancelRound, actions.cancel)}
        >
          {s.cancelRound}
        </button>
      )}
    </>
  )
}

/** Past rounds as rows of unicorns and poops, newest first. */
export function History({
  history,
  nameOf,
}: {
  history: readonly HistoryRound[]
  nameOf: (id: string) => string
}) {
  if (history.length === 0) return null
  return (
    <details className="card">
      <summary>{s.history}</summary>
      <ul className="player-list">
        {[...history].reverse().map((h) => (
          <li key={h.round_no} className="zaeh-past">
            <span className="player-name">{h.question ?? s.ownQuestion}</span>
            <span className="muted">
              {s.round(h.round_no)} · {nameOf(h.captain_id)}
            </span>
            <span>{h.reveals.map((r) => (r.mistake ? '💩' : '🦄')).join('')}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

function RoundResult({ round, nameOf }: { round: HistoryRound; nameOf: (id: string) => string }) {
  const mistakes = round.reveals.filter((r) => r.mistake).length
  const answers = round.reveals.filter((r) => r.answer)
  return (
    <>
      {mistakes === 0 && <Confetti />}
      <QuestionCard question={round.question} from={round.scale_from} to={round.scale_to} />
      <section className={`card center result ${mistakes === 0 ? 'correct' : 'wrong'}`}>
        <p className="result-headline">
          {mistakes === 0 ? s.perfect : s.roundMistakes(mistakes)}
        </p>
        <RevealTrack reveals={round.reveals} nameOf={nameOf} />
        {answers.length > 0 && (
          <ul className="zaeh-answers">
            {answers.map((r) => (
              <li key={r.player_id}>
                <strong>{r.number}</strong> «{r.answer}»
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function BetweenRounds({
  onDecks,
  ...props
}: PhaseProps & { onDecks: (decks: DeckChoice) => void }) {
  const { snapshot, room, players, nameOf, isHost, actions, busy, run, browse } = props
  const { game, history, decks } = snapshot
  const [writing, setWriting] = useState(false)
  const [own, setOwn] = useState('')
  const last = game.phase === 'done' ? history.at(-1) : undefined
  const waiting = players.filter((p) => !game.captain_ids.includes(p.user_id))

  function submit(e: FormEvent) {
    e.preventDefault()
    run(() => actions.claim({ own }))
  }

  return (
    <>
      {last && <RoundResult round={last} nameOf={nameOf} />}
      <section className="card stack">
        <h2>{game.rounds_played === 0 ? s.firstCaptain : s.nextCaptain}</h2>
        <p className="muted">{s.captainHelp}</p>
        {game.rounds_played > 0 && waiting.length > 0 && (
          <p>{s.neverCaptain(waiting.map((p) => p.name).join(', '))}</p>
        )}
        <button type="button" className="button" onClick={browse}>
          {s.pick}
        </button>
        <button
          type="button"
          className="button secondary"
          aria-expanded={writing}
          onClick={() => setWriting(!writing)}
        >
          {s.ownQuestion}
        </button>
        {writing && (
          <form className="stack" onSubmit={submit}>
            <label>
              {s.ownQuestionLabel}
              <input
                value={own}
                onChange={(e) => setOwn(e.target.value)}
                maxLength={200}
                placeholder={s.ownQuestionPlaceholder}
                autoComplete="off"
              />
            </label>
            <button className="button" disabled={busy}>
              {s.iAmCaptain}
            </button>
          </form>
        )}
      </section>
      <section className="card">
        <DeckPicker decks={decks} isHost={isHost} busy={busy} onChange={onDecks} />
      </section>
      <InviteBanner room={room} text={s.joinNow(room.code)} />
      <History history={history} nameOf={nameOf} />
    </>
  )
}
