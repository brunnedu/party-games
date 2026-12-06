import { useState, type FormEvent } from 'react'
import type { GameDefinition, GameViewProps } from '../game'
import { roomApi } from '../room/api'
import { save } from '../storage'
import { t } from '../strings.de'
import { ErrorMessage } from './components'
import { useConfirm } from './ConfirmDialog'
import { GamePicker } from './GamePicker'
import { Invite } from './Invite'
import { PlayerList } from './PlayerList'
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
  const [renaming, setRenaming] = useState(false)
  const me = players.find((p) => p.user_id === userId)
  const [newName, setNewName] = useState('')

  function rename(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    void run(async () => {
      await roomApi.rename(room.id, name)
      save('name', name)
      setRenaming(false)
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
          onRename={
            renaming
              ? undefined
              : () => {
                  setNewName(me?.name ?? '')
                  setRenaming(true)
                }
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
        {renaming && (
          <form className="stack" onSubmit={rename}>
            <label>
              {t.renameLabel}
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={20}
                autoComplete="nickname"
                autoFocus
                required
              />
            </label>
            <div className="row">
              <button className="button" disabled={busy || !newName.trim()}>
                {t.save}
              </button>
              <button type="button" className="button secondary" onClick={() => setRenaming(false)}>
                {t.cancel}
              </button>
            </div>
          </form>
        )}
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
    </>
  )
}
