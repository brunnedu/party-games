import type { GameViewProps } from '../../core/game'
import { roomApi } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { Avatar } from '../../core/ui/Avatar'
import { ErrorMessage } from '../../core/ui/components'
import { useConfirm, type Confirmation } from '../../core/ui/ConfirmDialog'
import { PlayerList } from '../../core/ui/PlayerList'
import { useAction } from '../../core/ui/useAction'
import { stepActions, zaehApi } from './api'
import { BetweenRounds, History, Round, type PhaseProps } from './phases'
import { QuestionSheet } from './QuestionSheet'
import { s } from './strings.de'
import { useQuestionSheet } from './useQuestionSheet'
import '../../core/ui/game.css'
import './eis-bis-zaeh.css'

export function ZaehGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => zaehApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const sheet = useQuestionSheet()
  const snapshot = query.data
  // Kicking and finishing stay valid across rounds, but not past the end.
  const hostConfirm = useConfirm(String(snapshot?.game.phase === 'game_over'))
  // A question about the round is outdated once another number is revealed.
  const roundConfirm = useConfirm(`${snapshot?.game.step}:${snapshot?.game.reveals.length}`)

  if (!snapshot) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const playerOf = (id: string) => players.find((p) => p.user_id === id)
  // Past rounds can name people who have left since.
  const nameOf = (id: string) => playerOf(id)?.name ?? s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const over = game.phase === 'game_over'
  const between = game.phase === 'choosing' || game.phase === 'done'
  const isCaptain = game.captain_id === userId

  const confirmHostThen = (question: Confirmation, action: () => Promise<unknown>) => () =>
    hostConfirm.ask(question, () => void run(action))

  const props: PhaseProps = {
    snapshot,
    room,
    players,
    userId,
    nameOf,
    playerOf,
    isHost,
    actions,
    busy,
    run: (action) => void run(action),
    confirmThen: (question, action) => roundConfirm.ask(question, () => void run(action)),
    browse: sheet.open,
  }

  // The totals include what has been revealed of the running round.
  const revealed = game.phase === 'round' ? game.reveals : []
  const poops = game.poops + revealed.filter((r) => r.mistake).length
  const unicorns = game.unicorns + revealed.filter((r) => !r.mistake).length

  let content
  if (over) {
    content = (
      <>
        <section className="card center secret">
          <h2>{s.gameOver}</h2>
          <p className="zaeh-total" aria-label={s.totalLabel(unicorns, poops)}>
            {s.total(unicorns, poops)}
          </p>
          <p>{s.roundsPlayed(game.rounds_played)}</p>
        </section>
        <History history={snapshot.history} nameOf={nameOf} />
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
  } else if (between) {
    content = (
      // A new key per screen closes and empties the own-question form.
      <BetweenRounds
        key={game.step}
        {...props}
        onDecks={(decks) => void run(() => zaehApi.setDecks(room.id, decks))}
      />
    )
  } else {
    // A new key per round resets the typed answer and hides the number.
    content = <Round key={game.step} {...props} />
  }

  return (
    <>
      {!over && (
        <div className="status-bar">
          <span>{s.round(game.rounds_played + (game.phase === 'done' ? 0 : 1))}</span>
          <strong aria-label={s.totalLabel(unicorns, poops)}>{s.total(unicorns, poops)}</strong>
          {game.phase === 'round' && game.captain_id && (
            <div className={isCaptain ? 'role highlight' : 'role'}>
              <Avatar player={playerOf(game.captain_id)} />
              {isCaptain ? s.youAreCaptain : s.isCaptain(nameOf(game.captain_id))}
            </div>
          )}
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
            {game.phase === 'round' && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => props.confirmThen(s.confirmCancelRound, actions.cancel)}
              >
                {s.cancelRound}
              </button>
            )}
            <button
              className="button secondary"
              disabled={busy}
              onClick={confirmHostThen(s.confirmFinish, () => zaehApi.finish(room.id))}
            >
              {s.finish}
            </button>
          </div>
        </details>
      )}
      {sheet.isOpen && (
        <QuestionSheet
          decks={snapshot.decks}
          played={snapshot.played}
          onClose={sheet.close}
          busy={busy}
          error={error}
          running={
            game.phase === 'round' && !isCaptain ? nameOf(game.captain_id ?? '') : undefined
          }
          onPick={
            between
              ? async (question) => {
                  let picked = false
                  await run(async () => {
                    await actions.claim(question)
                    picked = true
                  })
                  return picked
                }
              : undefined
          }
        />
      )}
      {hostConfirm.dialog}
      {roundConfirm.dialog}
    </>
  )
}
