import type { ComponentType } from 'react'
import type { GameViewProps } from '../../core/game'
import { roomApi, type Player } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { useStandings } from '../../core/ui/standings'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { Confetti } from '../../core/ui/Confetti'
import { useConfirm, type Confirmation } from '../../core/ui/ConfirmDialog'
import { PlayerList } from '../../core/ui/PlayerList'
import { ranking } from '../../core/ui/ranking'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { useAction } from '../../core/ui/useAction'
import { pimalApi, stepActions, type Phase, type Snapshot } from './api'
import { Betting } from './Betting'
import { formatNumber } from './numbers'
import { Guessing, QuestionCard, Resolved, Timer, type PhaseProps } from './phases'
import { s } from './strings.de'
import '../../core/ui/game.css'
import './pi-mal-duume.css'

const PHASES: Record<Exclude<Phase, 'game_over'>, ComponentType<PhaseProps>> = {
  guessing: Guessing,
  betting: Betting,
  result: Resolved,
}

function GameOver({
  snapshot: { game, scores, history },
  players,
  userId,
}: {
  snapshot: Snapshot
  players: Player[]
  userId: string
}) {
  const winners = ranking(players, scores).filter((r) => r.rank === 1 && r.score > 0)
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
        {game.questions_done < game.questions_total && <p>{s.endedEarly}</p>}
      </section>
      <section className="card">
        <h2>{s.scores}</h2>
        <Scoreboard players={players} scores={scores} userId={userId} />
      </section>
      {history.length > 0 && (
        <details className="card">
          <summary>{s.history}</summary>
          <ul className="player-list">
            {history.map((h) => (
              <li key={h.question_no} className="pimal-past">
                <span>{h.question}</span>
                <strong>
                  {formatNumber(h.answer, h.unit)} <span className="muted">{h.unit}</span>
                </strong>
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

export function PimalGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => pimalApi.snapshot(room.id), `${room.id}:${room.version}`)
  const reload = () => Promise.all([refresh(), query.refresh()])
  const { busy, error, run } = useAction(reload)
  const snapshot = query.data
  useStandings(snapshot?.scores ?? null)
  // Kicking and aborting stay valid across questions, but not past the end.
  const hostConfirm = useConfirm(String(snapshot?.game.phase === 'game_over'))
  // A question about this screen is outdated on the next one.
  const stepConfirm = useConfirm(String(snapshot?.game.step))

  if (!snapshot) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const playerOf = (id: string) => players.find((p) => p.user_id === id)
  // The board can name people who have left since.
  const nameOf = (id: string) =>
    playerOf(id)?.name ??
    game.slots.flatMap((slot) => slot.authors).find((a) => a.id === id)?.name ??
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
        <QuestionCard question={game.question} unit={game.unit} />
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
          reload={reload}
        />
      </>
    )
  }

  // After the result, the question that just ended is already counted.
  const questionNumber = game.questions_done + (game.phase === 'result' ? 0 : 1)

  return (
    <>
      {!over && (
        <div className="status-bar">
          <span>{s.question(questionNumber, game.questions_total)}</span>
          <strong>{s.ownScore(formatNumber(snapshot.scores[userId] ?? 0))}</strong>
          {game.phase !== 'result' && <Timer key={game.step} elapsed={snapshot.phase_seconds} />}
        </div>
      )}
      {content}
      <ErrorMessage>{error}</ErrorMessage>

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
            {game.phase !== 'result' && (
              <>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void run(actions.force)}
                >
                  {s.force}
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => confirmThen(s.confirmReplace, actions.replace)}
                >
                  {s.replace}
                </button>
              </>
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
