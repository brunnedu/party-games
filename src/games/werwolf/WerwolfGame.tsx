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
import { stepActions, werwolfApi, type Phase, type Snapshot } from './api'
import { Board, Day, Hunter, Over, Reveal, Vote, VoteResult } from './Day'
import { Night, NightIdle } from './Night'
import { chime, soft, unlockAudio } from './sound'
import { s } from './strings.de'
import '../../core/ui/game.css'
import './werwolf.css'

/** Nobody left who could take the turn of this role. */
function roleGone(snapshot: Snapshot, role: 'seer' | 'witch') {
  return !snapshot.special[role] || snapshot.players.some((p) => !p.alive && p.role === role)
}

export function WerwolfGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => werwolfApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  const phase = snapshot?.game.phase
  const step = snapshot?.game.step
  const hostConfirm = useConfirm(String(phase === 'game_over'))

  // Browsers only play sound after a tap: the first one in the game unlocks it.
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    return () => window.removeEventListener('pointerdown', unlockAudio)
  }, [])

  // Which screen we are on, and the one before: the night is run by sounds.
  const [track, setTrack] = useState<{ step: number; phase: Phase; from?: Phase } | null>(null)
  const [cued, setCued] = useState<number | null>(null)
  if (phase && step !== undefined && track?.step !== step) {
    setTrack({ step, phase, from: track?.phase })
  }
  const isNight = (p?: Phase) => !!p?.startsWith('night')
  // Every night step, and the morning, waits for its sound: 5 seconds after
  // everyone closed their eyes for the wolves, 2 to 3 seconds for the others.
  // Until then everyone has the same dark screen.
  const needsCue = !!track && (isNight(track.phase) || isNight(track.from))
  const waiting = needsCue && cued !== track?.step
  const trackStep = track?.step
  const trackPhase = track?.phase
  const afterNight = isNight(track?.from)
  useEffect(() => {
    if (!needsCue || trackStep === undefined || cued === trackStep) return
    const timer = setTimeout(
      () => {
        if (trackPhase === 'night_seer') soft(1)
        else if (trackPhase === 'night_witch') soft(2)
        else if (trackPhase !== 'night_wolves') chime()
        setCued(trackStep)
      },
      afterNight ? 2000 + Math.random() * 1000 : 5000,
    )
    return () => clearTimeout(timer)
  }, [needsCue, trackStep, trackPhase, afterNight, cued])

  // The seer or witch is dead or not in the game: the night goes on after a
  // random pause, so that nobody can hear whether they are still alive.
  const skipping =
    snapshot !== null &&
    snapshot !== undefined &&
    cued === step &&
    ((phase === 'night_seer' && roleGone(snapshot, 'seer')) ||
      (phase === 'night_witch' && roleGone(snapshot, 'witch')))
  useEffect(() => {
    if (!skipping || step === undefined) return
    const timer = setTimeout(
      () => {
        stepActions(room.id, step)
          .skip()
          // Another phone was faster: nothing to do.
          .catch(() => undefined)
          .then(() => query.refresh())
      },
      5000 + Math.random() * 4000,
    )
    return () => clearTimeout(timer)
    // query.refresh changes with every render; the step is what matters.
  }, [skipping, step, room.id])

  if (!snapshot) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  const { game } = snapshot
  const isHost = room.host_id === userId
  const nameOf = (id: string) => players.find((p) => p.user_id === id)?.name ?? s.someone
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)
  const view = { room, snapshot, actions, userId, isHost, busy, act, nameOf }
  const over = game.phase === 'game_over'

  if (waiting) {
    return (
      <div className="ww-night">
        <NightIdle dead={!!snapshot.me && !snapshot.me.alive} />
      </div>
    )
  }

  if (game.phase.startsWith('night')) {
    return (
      <>
        <Night {...view} />
        <ErrorMessage>{error}</ErrorMessage>
      </>
    )
  }

  return (
    <>
      <div className="ww">
        {game.phase === 'reveal' && <Reveal {...view} />}
        {game.phase === 'day' && <Day {...view} />}
        {game.phase === 'vote' && <Vote {...view} />}
        {game.phase === 'vote_result' && <VoteResult {...view} />}
        {game.phase === 'hunter' && <Hunter {...view} />}
        {over && (
          <Over
            snapshot={snapshot}
            players={players}
            isHost={isHost}
            busy={busy}
            onAgain={() => act(() => werwolfApi.start(room.id))}
            onLobby={() => act(() => roomApi.returnToLobby(room.id))}
          />
        )}
        {!over && game.phase !== 'reveal' && (
          <section className="card stack">
            <h2>{s.village}</h2>
            <Board snapshot={snapshot} players={players} />
          </section>
        )}
        <ErrorMessage>{error}</ErrorMessage>
      </div>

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
                  hostConfirm.ask(t.confirmKick(p.name), () =>
                    act(() => roomApi.kick(room.id, p.user_id)),
                  )
              : undefined
          }
        />
      </details>

      {isHost && !over && (
        <details className="card">
          <summary>{s.hostTools}</summary>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() =>
              hostConfirm.ask(s.confirmAbort, () => act(() => roomApi.returnToLobby(room.id)))
            }
          >
            {s.abort}
          </button>
        </details>
      )}
      {hostConfirm.dialog}
    </>
  )
}
