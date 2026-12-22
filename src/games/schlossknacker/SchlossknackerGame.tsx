import type { GameViewProps } from '../../core/game'
import { roomApi } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import { PlayerList } from '../../core/ui/PlayerList'
import { useStandings } from '../../core/ui/standings'
import { useAction } from '../../core/ui/useAction'
import { schlossknackerApi, stepActions } from './api'
import { Guessing, Result, Setting } from './phases'
import { s } from './strings.de'
import '../../core/ui/game.css'
import './schlossknacker.css'

const PHASES = { setting: Setting, guessing: Guessing, result: Result }

export function SchlossknackerGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => schlossknackerApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  useStandings(snapshot && Object.keys(snapshot.scores).length ? snapshot.scores : null)
  // Questions are outdated once the screen moves on.
  const confirm = useConfirm(`${snapshot?.game.step}`)

  if (!snapshot) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const nameOf = (id: string) => players.find((p) => p.user_id === id)?.name ?? s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const PhaseView = PHASES[game.phase]
  // The forms stay open, with their text, if saving fails.
  const attempt = async (action: () => Promise<unknown>) => {
    let worked = false
    await run(async () => {
      await action()
      worked = true
    })
    return worked
  }

  return (
    <>
      <div className="status-bar">
        <strong>{s.round(game.round_no)}</strong>
      </div>
      <PhaseView
        // A new key per screen empties what was typed.
        key={game.step}
        snapshot={snapshot}
        players={players}
        userId={userId}
        isHost={isHost}
        nameOf={nameOf}
        actions={actions}
        busy={busy}
        run={attempt}
        askFill={() => confirm.ask(s.confirmFill, () => void run(actions.fill))}
      />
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
                  confirm.ask(t.confirmKick(p.name), () =>
                    void run(() => roomApi.kick(room.id, p.user_id)),
                  )
              : undefined
          }
        />
      </details>

      {isHost && (
        <details className="card">
          <summary>{s.hostTools}</summary>
          <div className="stack">
            {game.phase === 'guessing' && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => confirm.ask(s.confirmEndRound, () => void run(actions.endRound))}
              >
                {s.endRound}
              </button>
            )}
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                confirm.ask(s.confirmEndGame, () => void run(() => roomApi.returnToLobby(room.id)))
              }
            >
              {s.endGame}
            </button>
          </div>
        </details>
      )}
      {confirm.dialog}
    </>
  )
}
