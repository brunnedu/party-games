// The guessing and result screens. Betting has its own file.
import { useEffect, useState, type FormEvent } from 'react'
import type { Player, Room } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { Confetti } from '../../core/ui/Confetti'
import type { Confirmation } from '../../core/ui/ConfirmDialog'
import { InviteBanner } from '../../core/ui/Invite'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { AvatarProgress } from '../../core/ui/Waiting'
import type { Snapshot, StepActions } from './api'
import { Board } from './Board'
import { formatChange, formatNumber, parseGuess } from './numbers'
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
  /** Asks first; the question closes if the game moves on. */
  confirmThen: (question: Confirmation, action: () => Promise<unknown>) => void
  reload: () => Promise<unknown>
}

const TIMER_SECONDS = 60

/** Counts down from when the phase began. It only warns. */
export function Timer({ elapsed }: { elapsed: number }) {
  // When it runs out, by this phone's clock.
  const [end] = useState(() => performance.now() + (TIMER_SECONDS - elapsed) * 1000)
  const left = () => Math.max(0, Math.ceil((end - performance.now()) / 1000))
  const [seconds, setSeconds] = useState(left)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(left()), 250)
    return () => clearInterval(timer)
  }, [])
  return (
    <span className={seconds === 0 ? 'pimal-timer over' : 'pimal-timer'} role="timer">
      {seconds === 0 ? s.timeUp : s.timeLeft(seconds)}
    </span>
  )
}

export function QuestionCard({ question, unit }: { question: string; unit: string }) {
  return (
    <section className="card center secret">
      <p className="pimal-question">{question}</p>
      <p className="muted">{s.unit(unit)}</p>
    </section>
  )
}

export function Guessing({ snapshot, players, playerOf, actions, busy, run }: PhaseProps) {
  const { game, own_guess } = snapshot
  const [text, setText] = useState(own_guess === null ? '' : String(own_guess))
  const value = parseGuess(text)
  const unchanged = value !== null && value === own_guess

  function submit(e: FormEvent) {
    e.preventDefault()
    if (value !== null && !unchanged) run(() => actions.guess(value))
  }

  return (
    <>
      <form className="card stack" onSubmit={submit}>
        {own_guess !== null && (
          <>
            <p className="pimal-own" aria-live="polite">
              {s.yourGuess(formatNumber(own_guess, game.unit))}
            </p>
            <p className="muted">{s.guessHelp}</p>
          </>
        )}
        <label>
          {s.guessLabel}
          <input
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={30}
            placeholder={s.guessPlaceholder}
            autoComplete="off"
            enterKeyHint="send"
          />
        </label>
        {/* Spelled out, so that a zero too many stands out. */}
        {text.trim() !== '' && !unchanged && (
          <p className={value === null ? 'error' : 'pimal-preview'}>
            {value === null ? s.guessInvalid : s.guessPreview(formatNumber(value, game.unit))}
          </p>
        )}
        <button className="button" disabled={busy || value === null || unchanged}>
          {own_guess === null ? s.sendGuess : s.changeGuess}
        </button>
      </form>
      <section className="card center">
        <p className="muted">{s.waitingForGuesses}</p>
        <AvatarProgress
          ids={players.map((p) => p.user_id)}
          doneIds={game.done_ids}
          playerOf={playerOf}
        />
      </section>
    </>
  )
}

export function Resolved(props: PhaseProps) {
  const { snapshot, room, players, userId, nameOf, playerOf, isHost, actions, busy } = props
  const { run, confirmThen } = props
  const { game, bets, scores } = snapshot
  const result = game.result!
  const gains = Object.entries(result.gains)
    .map(([id, gain]) => ({ id, ...gain, total: gain.bonus + gain.bets }))
    .sort((a, b) => b.total - a.total)
  const last = game.questions_done >= game.questions_total

  return (
    <>
      {(result.gains[userId]?.bonus ?? 0) > 0 && <Confetti />}
      <section className="card center result correct">
        <p className="muted">{s.answer}</p>
        <p className="final-score pimal-answer">{formatNumber(result.answer, game.unit)}</p>
        <p>{game.unit}</p>
        {result.note && <p className="muted">{result.note}</p>}
        <a href={result.source} target="_blank" rel="noreferrer">
          {s.source}
        </a>
      </section>

      <section className="card stack">
        <h2>{s.boardTitle}</h2>
        <Board
          slots={game.slots}
          unit={game.unit}
          bets={bets}
          playerOf={playerOf}
          nameOf={nameOf}
          winner={result.winner}
        />
      </section>

      {gains.length > 0 && (
        <section className="card">
          <h2>{s.changesTitle}</h2>
          <ul className="player-list">
            {gains.map((g) => (
              <li key={g.id}>
                <Avatar player={playerOf(g.id)} small />
                <span className="pimal-gain">
                  <span className="player-name">{nameOf(g.id)}</span>
                  <span className="muted">
                    {[
                      g.bonus > 0 && s.bonus(formatNumber(g.bonus)),
                      s.bets(formatChange(g.bets)),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <strong className="pimal-change">{formatChange(g.total)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>{s.scores}</h2>
        <Scoreboard players={players} scores={scores} userId={userId} />
      </section>

      {isHost ? (
        <>
          <button className="button" disabled={busy} onClick={() => run(actions.next)}>
            {last ? s.showRanking : s.nextQuestion}
          </button>
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={() => confirmThen(s.confirmAnnul, actions.replace)}
          >
            {s.annul}
          </button>
        </>
      ) : (
        <p className="muted center">{s.waitingForNext}</p>
      )}
      <InviteBanner room={room} text={s.joinNow(room.code)} />
    </>
  )
}
