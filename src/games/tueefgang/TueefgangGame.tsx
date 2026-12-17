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
import { stepActions, tueefgangApi } from './api'
import { questionText } from './questions'
import { s } from './strings.de'
import '../../core/ui/game.css'
import './tueefgang.css'

/** The optional minute of looking at each other. Each phone counts on its own. */
function Minute() {
  const [end, setEnd] = useState<number>()
  const [left, setLeft] = useState(60)

  useEffect(() => {
    if (end === undefined) return
    const timer = setInterval(
      () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))),
      250,
    )
    return () => clearInterval(timer)
  }, [end])

  if (end === undefined) {
    return (
      <button type="button" className="button" onClick={() => setEnd(Date.now() + 60_000)}>
        {s.startTimer}
      </button>
    )
  }
  return (
    <p className="tg-time center" role="timer">
      {left > 0 ? s.timeLeft(left) : s.timeUp}
    </p>
  )
}

export function TueefgangGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => tueefgangApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  const game = snapshot?.game
  const hostConfirm = useConfirm(String(game?.phase === 'game_over'))

  if (!snapshot || !game) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const isHost = room.host_id === userId
  const partnerId = game.player_ids.find((id) => id !== userId)
  const partner = players.find((p) => p.user_id === partnerId)?.name ?? s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)

  const over = game.phase === 'game_over'
  const asking = game.asker === userId
  const asked = game.phase === 'pick' || game.phase === 'talk'
  const question = game.question === null ? undefined : questionText(game.question)

  const swap = (
    <button type="button" className="link-button" disabled={busy} onClick={() => act(actions.swap)}>
      {s.swap}
    </button>
  )
  const next = (label: string) => (
    <button type="button" className="button" disabled={busy} onClick={() => act(actions.next)}>
      {label}
    </button>
  )

  return (
    <>
      <div className={`tg tg-level-${game.level}`}>
        {!over && game.phase !== 'gaze' && (
          <p className="tg-depth">
            <strong>{s.depths[game.level - 1]}</strong>
            {asked && <span>{s.progress(game.turn)}</span>}
          </p>
        )}

        {game.phase === 'pick' && (
          <>
            {asking ? (
              <section className="card stack">
                <h2 className="center">{s.pickTitle(partner)}</h2>
                {snapshot.options.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="tg-option"
                    disabled={busy}
                    onClick={() => act(() => actions.pick(id))}
                  >
                    {questionText(id) ?? s.oldApp}
                  </button>
                ))}
              </section>
            ) : (
              <section className="card">
                <p className="muted center" role="status">
                  {s.picking(partner)}
                </p>
              </section>
            )}
            {swap}
          </>
        )}

        {game.phase === 'talk' && (
          <>
            <section className="card stack center">
              <p className="tg-question">{question ?? s.oldApp}</p>
              <p className="muted">{asking ? s.otherFirst(partner) : s.youFirst(partner)}</p>
            </section>
            {next(s.next)}
            <p className="muted center tg-hint">{s.nextHelp}</p>
            {swap}
          </>
        )}

        {game.phase === 'pause' && (
          <>
            <section className="card stack center">
              <h2>{s.pauseTitle}</h2>
              <p className="tg-question">{s.pauses[game.level - 1]}</p>
            </section>
            {next(s.deeper)}
          </>
        )}

        {game.phase === 'gaze' && (
          <>
            <section className="card stack center">
              <h2>{s.gazeTitle}</h2>
              <p>{s.gazeText}</p>
              <Minute />
            </section>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => act(actions.next)}
            >
              {s.finish}
            </button>
          </>
        )}

        {over && (
          <>
            <section className="card center stack">
              <p className="result-headline">{game.left_early ? s.endedEarly : s.over}</p>
              {!game.left_early && <p>{s.overText}</p>}
            </section>
            {isHost ? (
              <>
                <button
                  type="button"
                  className="button"
                  disabled={busy || players.length < 2}
                  onClick={() => act(() => tueefgangApi.start(room.id))}
                >
                  {s.again}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => act(() => roomApi.returnToLobby(room.id))}
                >
                  {s.toLobby}
                </button>
              </>
            ) : (
              <p className="muted center">{s.waitingForRematch}</p>
            )}
          </>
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
              hostConfirm.ask(s.confirmAbort, () =>
                act(() => roomApi.returnToLobby(room.id)),
              )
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
