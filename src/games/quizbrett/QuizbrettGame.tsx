import { useEffect, useState } from 'react'
import type { GameViewProps } from '../../core/game'
import { roomApi } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import { PlayerList } from '../../core/ui/PlayerList'
import { useAction } from '../../core/ui/useAction'
import { stepActions, quizbrettApi } from './api'
import { Gm } from './Gm'
import type { ViewProps } from './parts'
import { RolePicker } from './RolePicker'
import { unlockAudio } from './sound'
import { s } from './strings.de'
import { TeamPhone } from './Team'
import { Tv } from './Tv'
import '../../core/ui/game.css'
import './quizbrett.css'

export function QuizbrettGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => quizbrettApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const confirm = useConfirm('quizbrett')
  const [changing, setChanging] = useState(false)
  const snapshot = query.data
  const role = snapshot?.me.role ?? null

  // Browsers only play sound after a tap: the first one in the game unlocks it.
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    return () => window.removeEventListener('pointerdown', unlockAudio)
  }, [])

  if (!snapshot) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const hasGm = snapshot.roles.some((r) => r.role === 'gm')
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)
  const view: ViewProps = {
    snapshot,
    game,
    busy,
    act,
    actions,
    roomId: room.id,
    isHost,
  }

  // A device without a role, or one that wants a different one.
  if (!role || changing) {
    return (
      <div className="qb stack">
        <section className="card stack">
          <h2>{s.roleTitle}</h2>
          {!role && <p className="muted">{s.pickRoleFirst}</p>}
          <RolePicker
            roomId={room.id}
            mine={role}
            roles={snapshot.roles}
            players={players}
            names={game.names}
            onChanged={async () => {
              setChanging(false)
              await Promise.all([refresh(), query.refresh()])
            }}
          />
          {role && (
            <button type="button" className="button secondary" onClick={() => setChanging(false)}>
              {t.cancel}
            </button>
          )}
        </section>
        <ErrorMessage>{error}</ErrorMessage>
      </div>
    )
  }

  if (role === 'screen') {
    return (
      <>
        <Tv {...view} hasGm={hasGm} onChangeRole={() => setChanging(true)} />
        {error && (
          <div className="qb-tv-error">
            <ErrorMessage>{error}</ErrorMessage>
          </div>
        )}
        {confirm.dialog}
      </>
    )
  }

  return (
    <div className="qb stack">
      {role === 'gm' ? <Gm {...view} /> : <TeamPhone {...view} team={role === 'a' ? 0 : 1} />}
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
                    act(() => roomApi.kick(room.id, p.user_id)),
                  )
              : undefined
          }
        />
        <button type="button" className="button secondary" onClick={() => setChanging(true)}>
          {s.changeRole}
        </button>
      </details>

      {isHost && game.phase !== 'over' && (
        <details className="card">
          <summary>{s.hostTools}</summary>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() =>
              confirm.ask(s.confirmAbort, () => act(() => roomApi.returnToLobby(room.id)))
            }
          >
            {s.abort}
          </button>
        </details>
      )}
      {confirm.dialog}
    </div>
  )
}
