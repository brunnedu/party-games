// The three screens of a round: writing, voting and the reveal.
import { useEffect, useState, type FormEvent } from 'react'
import type { Player, Room } from '../../core/room/api'
import { ErrorMessage } from '../../core/ui/components'
import { Confetti } from '../../core/ui/Confetti'
import type { Confirmation } from '../../core/ui/ConfirmDialog'
import { InviteBanner } from '../../core/ui/Invite'
import { Avatar } from '../../core/ui/Avatar'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { AvatarProgress } from '../../core/ui/Waiting'
import type { Card, Snapshot, StepActions } from './api'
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
  /** The message of the last failed action, such as a fake that is too close. */
  error: string
}

const WRITING_SECONDS = 90
const VOTING_SECONDS = 60

/** Counts down from when the phase began. It only warns. */
export function Timer({ elapsed, seconds }: { elapsed: number; seconds: number }) {
  // When it runs out, by this phone's clock.
  const [end] = useState(() => performance.now() + (seconds - elapsed) * 1000)
  const left = () => Math.max(0, Math.ceil((end - performance.now()) / 1000))
  const [remaining, setRemaining] = useState(left)
  useEffect(() => {
    const timer = setInterval(() => setRemaining(left()), 250)
    return () => clearInterval(timer)
  }, [])
  return (
    <span className={remaining === 0 ? 'flunker-timer over' : 'flunker-timer'} role="timer">
      {remaining === 0 ? s.timeUp : s.timeLeft(remaining)}
    </span>
  )
}

export const timerSeconds = (phase: 'writing' | 'voting') =>
  phase === 'writing' ? WRITING_SECONDS : VOTING_SECONDS

/** The sentence, with its blank drawn as a gap. */
export function QuestionCard({ question }: { question: string }) {
  const [before, after = ''] = question.split('____')
  return (
    <section className="card center secret">
      <p className="flunker-question">
        {before}
        <span className="flunker-blank" role="img" aria-label={s.blank} />
        {after}
      </p>
    </section>
  )
}

const joinNames = (people: { name: string }[]) => people.map((p) => p.name).join(', ')

export function Writing({ snapshot, players, playerOf, isHost, actions, busy, run, error }: PhaseProps) {
  const { game, own_fake } = snapshot
  const [text, setText] = useState(own_fake ?? '')
  const value = text.trim().replace(/\s+/g, ' ')
  const unchanged = value === own_fake

  function submit(e: FormEvent) {
    e.preventDefault()
    if (value && !unchanged) run(() => actions.write(value))
  }

  return (
    <>
      <form className="card stack" onSubmit={submit}>
        <h2>{s.writeTitle}</h2>
        <p className="muted">{s.writeHelp}</p>
        {own_fake !== null && (
          <>
            <p className="flunker-own" aria-live="polite">
              {s.yourFake(own_fake)}
            </p>
            <p className="muted">{s.fakeHelp}</p>
          </>
        )}
        <label>
          {s.writeLabel}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={40}
            placeholder={s.writePlaceholder}
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="send"
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button className="button" disabled={busy || !value || unchanged}>
          {own_fake === null ? s.sendFake : s.changeFake}
        </button>
      </form>
      <section className="card center">
        <p className="muted">{s.waitingForFakes}</p>
        <AvatarProgress
          ids={players.map((p) => p.user_id)}
          doneIds={game.done_ids}
          playerOf={playerOf}
        />
        {isHost && (
          <button className="button secondary" disabled={busy} onClick={() => run(actions.next)}>
            {s.toVoting}
          </button>
        )}
      </section>
    </>
  )
}

export function Voting({ snapshot, players, playerOf, isHost, actions, busy, run, error }: PhaseProps) {
  const { game, cards, own_vote } = snapshot
  return (
    <>
      <section className="card stack">
        <h2>{s.voteTitle}</h2>
        <p className="muted">{s.voteHelp}</p>
        <ul className="flunker-cards">
          {cards.map((card, i) => (
            <li key={i}>
              <button
                type="button"
                className={[
                  'flunker-card',
                  own_vote === i && 'selected',
                  card.mine && 'mine',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={own_vote === i}
                disabled={busy || card.mine}
                onClick={() => run(() => actions.vote(i))}
              >
                <span className="flunker-card-text">{card.text}</span>
                {card.mine && <span className="tag">{s.ownCard}</span>}
                {own_vote === i && <span className="tag">{s.yourVote}</span>}
              </button>
            </li>
          ))}
        </ul>
        <ErrorMessage>{error}</ErrorMessage>
      </section>
      <section className="card center">
        <p className="muted">{s.waitingForVotes}</p>
        <AvatarProgress
          ids={players.map((p) => p.user_id)}
          doneIds={game.done_ids}
          playerOf={playerOf}
        />
        {isHost && (
          <button className="button secondary" disabled={busy} onClick={() => run(actions.next)}>
            {s.toReveal}
          </button>
        )}
      </section>
    </>
  )
}

function RevealedCard({ card, fact }: { card: Card; fact: { text: string; source: string } | null }) {
  const real = card.kind === 'real'
  return (
    <li className={`flunker-revealed ${card.kind}${card.mine ? ' mine' : ''}`}>
      <span className="flunker-card-text">{card.text}</span>
      <span className="muted">
        {real
          ? s.realAnswer
          : card.kind === 'house'
            ? s.madeUp
            : s.writtenBy(joinNames(card.authors ?? []))}
      </span>
      <span className="flunker-voters">
        {(card.voters ?? []).length > 0 ? s.votedBy(joinNames(card.voters!)) : s.nobodyVoted}
      </span>
      {real && fact && (
        <>
          <span>{fact.text}</span>
          <a href={fact.source} target="_blank" rel="noreferrer">
            {s.source}
          </a>
        </>
      )}
    </li>
  )
}

export function Reveal(props: PhaseProps) {
  const { snapshot, room, players, userId, nameOf, playerOf, isHost, actions, busy, run } = props
  const { game, cards, result, scores } = snapshot
  const shown = cards
    .filter((c) => c.shown)
    .sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0))
  const hidden = game.card_count - shown.length
  const last = game.round_no >= game.rounds_total
  const gains = Object.entries(result?.gains ?? {})
    .map(([id, gain]) => ({ id, ...gain }))
    .sort((a, b) => b.delta - a.delta)

  return (
    <>
      {(result?.gains[userId]?.delta ?? 0) > 0 && <Confetti />}
      <section className="card stack">
        <h2>{s.revealTitle}</h2>
        <ol className="flunker-cards">
          {shown.map((card) => (
            <RevealedCard
              key={card.pos}
              card={card}
              fact={result ? { text: result.fact, source: result.source } : null}
            />
          ))}
        </ol>
        {hidden > 0 && (
          <>
            <p className="muted center">{s.hiddenCards(hidden)}</p>
            {isHost ? (
              <button
                className="button"
                disabled={busy}
                onClick={() => run(() => actions.reveal(game.revealed))}
              >
                {hidden === 1 ? s.revealLast : s.revealNext}
              </button>
            ) : (
              <p className="muted center">{s.waitingForHost}</p>
            )}
          </>
        )}
      </section>

      {result && (
        <>
          <section className="card">
            <h2>{s.roundChanges}</h2>
            {gains.length === 0 ? (
              <p className="muted">{s.noGains}</p>
            ) : (
              <ul className="player-list">
                {gains.map((g) => (
                  <li key={g.id}>
                    <Avatar player={playerOf(g.id)} small />
                    <span className="flunker-gain">
                      <span className="player-name">{nameOf(g.id)}</span>
                      <span className="muted">
                        {[
                          g.correct > 0 && s.gainRight,
                          g.fooled > 0 && s.gainFooled(g.fooled),
                          g.fell > 0 && s.gainFell,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    {g.delta > 0 && <strong className="flunker-change">+{g.delta}</strong>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2>{s.scores}</h2>
            <Scoreboard players={players} scores={scores} userId={userId} />
          </section>

          {isHost ? (
            <button className="button" disabled={busy} onClick={() => run(actions.next)}>
              {last ? s.showRanking : s.nextRound}
            </button>
          ) : (
            <p className="muted center">{s.waitingForNext}</p>
          )}
          <InviteBanner room={room} text={s.joinNow(room.code)} />
        </>
      )}
    </>
  )
}
