import type { ComponentType } from 'react'
import type { GameViewProps } from '../../core/game'
import { roomApi, type Player } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { Confetti } from '../../core/ui/Confetti'
import { useConfirm, type Confirmation } from '../../core/ui/ConfirmDialog'
import { PlayerList } from '../../core/ui/PlayerList'
import { ranking } from '../../core/ui/ranking'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { useAction } from '../../core/ui/useAction'
import { useStandings } from '../../core/ui/standings'
import { flunkerApi, stepActions, type Snapshot, type Stats } from './api'
import {
  QuestionCard,
  Reveal,
  Timer,
  timerSeconds,
  Voting,
  Writing,
  type PhaseProps,
} from './phases'
import { s } from './strings.de'
import '../../core/ui/game.css'
import './flunker.css'

const PHASES: Record<'writing' | 'voting' | 'reveal', ComponentType<PhaseProps>> = {
  writing: Writing,
  voting: Voting,
  reveal: Reveal,
}

/** Who has the highest count of one kind, if anyone has more than none. */
function topBy(stats: Record<string, Stats>, key: keyof Stats, players: Player[]) {
  const counts = players.map((p) => ({ player: p, n: stats[p.user_id]?.[key] ?? 0 }))
  const best = Math.max(0, ...counts.map((c) => c.n))
  if (best === 0) return null
  return { n: best, names: counts.filter((c) => c.n === best).map((c) => c.player.name) }
}

function GameOver({
  snapshot: { game, scores, stats, history },
  players,
  userId,
}: {
  snapshot: Snapshot
  players: Player[]
  userId: string
}) {
  const winners = ranking(players, scores).filter((r) => r.rank === 1 && r.score > 0)
  const awards = [
    { title: s.awardFooled, top: topBy(stats, 'fooled', players), text: s.awardFooledText },
    { title: s.awardCorrect, top: topBy(stats, 'correct', players), text: s.awardCorrectText },
    { title: s.awardFell, top: topBy(stats, 'fell', players), text: s.awardFellText },
  ].filter((a) => a.top)
  return (
    <>
      {winners.some((w) => w.player.user_id === userId) && <Confetti />}
      <section className="card center secret">
        <h2>{s.gameOver}</h2>
        {winners.length > 0 && (
          <p className="result-headline">
            {s.winners(winners.map((w) => w.player.name).join(' & '), winners.length > 1)}
          </p>
        )}
        {game.round_no < game.rounds_total && <p>{s.endedEarly}</p>}
      </section>
      <section className="card">
        <h2>{s.scores}</h2>
        <Scoreboard players={players} scores={scores} userId={userId} />
      </section>
      {awards.length > 0 && (
        <section className="card">
          <h2>{s.awards}</h2>
          <ul className="player-list">
            {awards.map((a) => (
              <li key={a.title} className="flunker-award">
                <strong>{a.title}</strong>
                <span>{a.top!.names.join(' & ')}</span>
                <span className="muted">{a.text(a.top!.n)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {history.length > 0 && (
        <details className="card">
          <summary>{s.history}</summary>
          <ul className="player-list">
            {history.map((h) => (
              <li key={h.round_no} className="flunker-past">
                <span>{h.question}</span>
                <strong>{s.answerIs(h.answer)}</strong>
                <span className="muted">{h.fact}</span>
                <a href={h.source} target="_blank" rel="noreferrer">
                  {s.source}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

export function FlunkerGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => flunkerApi.snapshot(room.id), `${room.id}:${room.version}`)
  const reload = () => Promise.all([refresh(), query.refresh()])
  const { busy, error, run } = useAction(reload)
  const snapshot = query.data
  useStandings(snapshot?.scores ?? null)
  // Kicking and aborting stay valid across rounds, but not past the end.
  const hostConfirm = useConfirm(String(snapshot?.game.phase === 'game_over'))
  // A question about this screen is outdated on the next one.
  const stepConfirm = useConfirm(String(snapshot?.game.step))

  if (!snapshot) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const playerOf = (id: string) => players.find((p) => p.user_id === id)
  // Names on the cards stay, even when someone has left since.
  const nameOf = (id: string) =>
    playerOf(id)?.name ??
    snapshot.cards.flatMap((c) => [...(c.authors ?? []), ...(c.voters ?? [])]).find((p) => p.id === id)
      ?.name ??
    s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const over = game.phase === 'game_over'

  const confirmHostThen = (question: Confirmation, action: () => Promise<unknown>) => () =>
    hostConfirm.ask(question, () => void run(action))
  const confirmThen = (question: Confirmation, action: () => Promise<unknown>) =>
    stepConfirm.ask(question, () => void run(action))

  let content
  if (game.phase === 'game_over') {
    content = (
      <>
        <GameOver snapshot={snapshot} players={players} userId={userId} />
        {isHost ? (
          <button
            className="button"
            disabled={busy}
            onClick={() => void run(() => roomApi.returnToLobby(room.id))}
          >
            {s.playAgain}
          </button>
        ) : (
          <p className="muted center">{s.waitingForRematch}</p>
        )}
      </>
    )
  } else {
    const PhaseView = PHASES[game.phase]
    content = (
      <>
        <QuestionCard question={game.question ?? ''} />
        {/* A new key per screen resets inputs. */}
        <PhaseView
          key={game.step}
          snapshot={snapshot}
          room={room}
          players={players}
          userId={userId}
          nameOf={nameOf}
          playerOf={playerOf}
          isHost={isHost}
          actions={actions}
          busy={busy}
          run={(action) => void run(action)}
          confirmThen={confirmThen}
          error={error}
        />
      </>
    )
  }

  // Writing and voting show their own errors, next to the field.
  const ownError = game.phase === 'writing' || game.phase === 'voting'

  return (
    <>
      {!over && (
        <div className="status-bar">
          <span>{s.round(game.round_no, game.rounds_total)}</span>
          {game.double && <span className="tag">{s.double}</span>}
          <strong>{s.ownScore(snapshot.scores[userId] ?? 0)}</strong>
          {(game.phase === 'writing' || game.phase === 'voting') && (
            <Timer
              key={game.step}
              elapsed={snapshot.phase_seconds}
              seconds={timerSeconds(game.phase)}
            />
          )}
        </div>
      )}
      {content}
      {!ownError && <ErrorMessage>{error}</ErrorMessage>}

      <details className="card">
        <summary>{t.playersInRoom(players.length)}</summary>
        <PlayerList
          room={room}
          players={players}
          userId={userId}
          online={online}
          onKick={
            isHost
              ? (p) =>
                  confirmHostThen(t.confirmKick(p.name), () => roomApi.kick(room.id, p.user_id))()
              : undefined
          }
        />
      </details>

      {isHost && !over && (
        <details className="card">
          <summary>{s.hostTools}</summary>
          <div className="stack">
            {(game.phase === 'writing' || game.phase === 'voting') && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => confirmThen(s.confirmReplace, actions.replace)}
              >
                {s.replace}
              </button>
            )}
            <button
              className="button secondary"
              disabled={busy}
              onClick={confirmHostThen(s.confirmAbort, () => roomApi.returnToLobby(room.id))}
            >
              {s.abort}
            </button>
          </div>
        </details>
      )}
      {hostConfirm.dialog}
      {stepConfirm.dialog}
    </>
  )
}
