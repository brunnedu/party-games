import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { parseAvatar, seatAvatar } from '../avatar/avatar'
import type { GameDefinition, GameViewProps } from '../game'
import { roomApi } from '../room/api'
import { save } from '../storage'
import { t } from '../strings.de'
import { ErrorMessage } from './components'
import { useConfirm } from './ConfirmDialog'
import { GamePicker } from './GamePicker'
import { Invite } from './Invite'
import { PlayerList } from './PlayerList'
import { ProfileSheet } from './ProfileSheet'
import { useAction } from './useAction'

export function Lobby({
  game,
  room,
  players,
  userId,
  online,
  refresh,
}: GameViewProps & { game: GameDefinition }) {
  const { busy, error, run } = useAction(refresh)
  const confirm = useConfirm()
  const isHost = room.host_id === userId
  const missing = game.minPlayers - players.length
  const [picking, setPicking] = useState(false)
  const me = players.find((p) => p.user_id === userId)
  const navigate = useNavigate()
  const location = useLocation()
  // Open sheets are a step in the browser's history, so that "back" closes them.
  const editing = (location.state as { sheet?: string } | null)?.sheet === 'profile'

  function saveProfile(name: string, avatar: string) {
    void run(async () => {
      await roomApi.setProfile(room.id, name, avatar)
      save('name', name)
      save('avatar', avatar)
      navigate(-1)
    })
  }

  return (
    <>
      <section className="card center stack">
        <p className="muted">{t.scanOrEnter}</p>
        <p className="room-code" aria-label={t.roomCode}>
          {room.code}
        </p>
        <Invite room={room} />
      </section>

      {isHost && (
        picking ? (
          <GamePicker
            current={game}
            playerCount={players.length}
            disabled={busy}
            onClose={() => setPicking(false)}
            onPick={(next) =>
              void run(async () => {
                await roomApi.changeGame(room.id, next.id)
                setPicking(false)
              })
            }
          />
        ) : (
          <button type="button" className="button secondary" onClick={() => setPicking(true)}>
            {t.changeGame}
          </button>
        )
      )}

      {game.LobbySettings && (
        <game.LobbySettings
          room={room}
          players={players}
          userId={userId}
          online={online}
          refresh={refresh}
        />
      )}

      <section className="card stack">
        <h2>{t.playersInRoom(players.length)}</h2>
        <PlayerList
          room={room}
          players={players}
          userId={userId}
          online={online}
          onEdit={() => navigate(location, { state: { sheet: 'profile' } })}
          onUnlock={
            isHost ? (p) => void run(() => roomApi.unlockPlayer(room.id, p.user_id)) : undefined
          }
          onKick={
            isHost
              ? (p) =>
                  confirm.ask(t.confirmKick(p.name), () =>
                    void run(() => roomApi.kick(room.id, p.user_id)),
                  )
              : undefined
          }
        />
        {isHost ? (
          <button
            className="button"
            disabled={busy || missing > 0}
            onClick={() => void run(() => game.start(room.id))}
          >
            {missing > 0 ? t.needPlayers(missing) : t.startGame}
          </button>
        ) : (
          <p className="muted center">{t.waitingForHost}</p>
        )}
        <ErrorMessage>{error}</ErrorMessage>
      </section>
      {confirm.dialog}
      {editing && me && (isHost || !me.locked) && (
        <ProfileSheet
          name={me.name}
          avatar={parseAvatar(me.avatar) ?? seatAvatar(me.seat_order)}
          color={game.color}
          // The lock doesn't apply to the host.
          locks={!isHost}
          busy={busy}
          error={error}
          onSave={saveProfile}
          onClose={() => navigate(-1)}
        />
      )}
    </>
  )
}
