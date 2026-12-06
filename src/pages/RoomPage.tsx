import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import type { GameDefinition } from '../core/game'
import { myAvatar } from '../core/avatar/mine'
import { SecretName } from '../core/egg/SecretName'
import { roomApi, type RoomSnapshot } from '../core/room/api'
import { useQuery } from '../core/room/useQuery'
import { useRoomChannel } from '../core/room/useRoomChannel'
import { errorText } from '../core/rpc'
import { save } from '../core/storage'
import { t } from '../core/strings.de'
import { ensureUserId } from '../core/supabase'
import { avatarFor } from '../core/ui/Avatar'
import { ErrorMessage, Notice, Page } from '../core/ui/components'
import { useConfirm } from '../core/ui/ConfirmDialog'
import { JoinForm } from '../core/ui/JoinForm'
import { Lobby } from '../core/ui/Lobby'
import { PasswordForm } from '../core/ui/PasswordForm'
import { RulesSheet } from '../core/ui/RulesSheet'
import { Scoreboard } from '../core/ui/Scoreboard'
import { Sheet } from '../core/ui/Sheet'
import { StandingsContext, type Scores } from '../core/ui/standings'
import { useAction } from '../core/ui/useAction'
import { useWakeLock } from '../core/ui/useWakeLock'
import { findGame } from '../games/registry'

// Only fetched by those who find it.
const FlappyEgg = lazy(() => import('../core/egg/FlappyEgg'))

export function RoomPage() {
  const params = useParams()
  const game = findGame(params.gameId)
  const code = (params.roomCode ?? '').toUpperCase()
  if (!game) return <Navigate to="/" replace />
  return <RoomLoader key={code} game={game} code={code} />
}

function RoomLoader({ game, code }: { game: GameDefinition; code: string }) {
  const [userId, setUserId] = useState<string>()
  const { data, error, refresh } = useQuery(async () => {
    const id = await ensureUserId()
    setUserId(id)
    return roomApi.snapshot(code)
  }, code)
  const wasMember = useRef(false)
  const online = useRoomChannel(data?.room.id, userId, () => void refresh())

  useEffect(() => {
    if (!data) return
    wasMember.current = true
    save(`last-room:${data.room.game_type}`, data.room.code)
  }, [data])

  // For the access log. It must never get in the way.
  const roomId = data?.room.id
  useEffect(() => {
    if (roomId) roomApi.noteReturn(roomId).catch(() => {})
  }, [roomId])

  if (data === undefined || !userId) {
    return <Notice>{error ? errorText(error) : t.loading}</Notice>
  }
  if (data === null) {
    // Not a member: either we just got removed, or we still have to join.
    return wasMember.current ? (
      <Notice>{t.notInRoom}</Notice>
    ) : (
      <JoinGate code={code} onJoined={refresh} />
    )
  }
  if (data.room.game_type !== game.id) {
    return <Navigate to={`/join/${code}`} replace />
  }
  return (
    <RoomView
      game={game}
      snapshot={data}
      userId={userId}
      online={online}
      refresh={refresh}
      stale={Boolean(error)}
    />
  )
}

function JoinGate({ code, onJoined }: { code: string; onJoined: () => Promise<void> }) {
  const invite = useSearchParams()[0].get('k') ?? ''
  const { data: info, error, refresh } = useQuery(
    () => roomApi.info(code, invite),
    `${code}:${invite}`,
  )
  if (info === undefined) return <Notice>{error ? errorText(error) : t.loading}</Notice>
  if (info === null) return <Notice>{t.errors.room_not_found}</Notice>
  if (info.access_required) {
    return (
      <Page title={t.joinRoomTitle(code)}>
        <PasswordForm invalidInvite={Boolean(invite)} onUnlocked={refresh} />
      </Page>
    )
  }
  if (!info.joinable) return <Notice>{t.errors.game_running}</Notice>
  return (
    <Page title={t.joinRoomTitle(code)}>
      <JoinForm
        submitLabel={t.join}
        onSubmit={async (name) => {
          await roomApi.join(code, name, invite)
          await onJoined()
        }}
      />
    </Page>
  )
}

function RoomView({
  game,
  snapshot: { room, players },
  userId,
  online,
  refresh,
  stale,
}: {
  game: GameDefinition
  snapshot: RoomSnapshot
  userId: string
  online: ReadonlySet<string> | null
  refresh: () => Promise<void>
  stale: boolean
}) {
  const navigate = useNavigate()
  const location = useLocation()
  // Open rules are a step in the browser's history, so that "back" closes them.
  const sheet = (location.state as { sheet?: 'rules' | 'standings' | 'egg' } | null)?.sheet
  const [scores, setScores] = useState<Scores | null>(null)
  const { busy, error, run } = useAction(refresh)
  // The question depends on whether a game is running.
  const leaveConfirm = useConfirm(room.status)
  const host = players.find((p) => p.user_id === room.host_id)
  const hostOffline = host && online && room.host_id !== userId && !online.has(room.host_id)
  const props = { room, players, userId, online, refresh }
  // Tells the room which animal this phone has chosen, once.
  const me = players.find((p) => p.user_id === userId)
  const needsAvatar = Boolean(me) && !me?.avatar
  useEffect(() => {
    if (needsAvatar) {
      // Without it, the seat's animal is shown; the next visit tries again.
      roomApi.setFirstAvatar(room.id, myAvatar()).then(refresh, () => {})
    }
  }, [needsAvatar, room.id])
  // People talk more than they tap, so phones would lock in the middle of a game.
  useWakeLock(room.status !== 'finished')

  function leave() {
    const question =
      room.status === 'playing'
        ? t.confirmLeaveRunning(game.rejoin ?? 'never')
        : t.confirmLeave
    leaveConfirm.ask(question, () =>
      void run(async () => {
        await roomApi.leave(room.id)
        save(`last-room:${game.id}`, '')
        navigate(`/${game.id}`)
      }),
    )
  }

  return (
    <Page
      title={
        <SecretName
          name={game.name}
          onFound={() => navigate(location, { state: { sheet: 'egg' } })}
        />
      }
    >
      <ErrorMessage>{stale ? t.errors.unknown : ''}</ErrorMessage>
      {hostOffline && (
        <div className="banner">
          <span>{t.hostOffline(host.name)}</span>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void run(() => roomApi.claimHost(room.id))}
          >
            {t.claimHost}
          </button>
        </div>
      )}
      <StandingsContext value={setScores}>
        {room.status === 'lobby' ? <Lobby game={game} {...props} /> : <game.View {...props} />}
      </StandingsContext>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="room-footer">
        <button
          type="button"
          className="link-button"
          aria-haspopup="dialog"
          onClick={() => navigate(location, { state: { sheet: 'rules' } })}
        >
          {t.rulesTitle}
        </button>
        {scores && (
          <>
            <span className="muted" aria-hidden>
              ·
            </span>
            <button
              type="button"
              className="link-button"
              aria-haspopup="dialog"
              onClick={() => navigate(location, { state: { sheet: 'standings' } })}
            >
              {t.standings}
            </button>
          </>
        )}
        <span className="muted" aria-hidden>
          ·
        </span>
        <button type="button" className="link-button" onClick={leave} disabled={busy}>
          {t.leave}
        </button>
      </div>
      {sheet === 'rules' && (
        <RulesSheet rules={game.rules} color={game.color} onClose={() => navigate(-1)} />
      )}
      {sheet === 'standings' && scores && (
        <Sheet
          title={t.standings}
          doneLabel={t.close}
          color={game.color}
          onClose={() => navigate(-1)}
        >
          <Scoreboard players={players} scores={scores} userId={userId} />
        </Sheet>
      )}
      {sheet === 'egg' && (
        <Suspense>
          <FlappyEgg
            animal={avatarFor(me).svg}
            color={game.color}
            onClose={() => navigate(-1)}
          />
        </Suspense>
      )}
      {leaveConfirm.dialog}
    </Page>
  )
}
