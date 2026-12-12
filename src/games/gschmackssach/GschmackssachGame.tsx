import { useState } from 'react'
import type { GameViewProps } from '../../core/game'
import { roomApi } from '../../core/room/api'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import { Confetti } from '../../core/ui/Confetti'
import { PlayerList } from '../../core/ui/PlayerList'
import { useAction } from '../../core/ui/useAction'
import { gschmackssachApi, stepActions } from './api'
import { Reveal } from './Reveal'
import { Sorter } from './Sorter'
import { s } from './strings.de'
import { Summary } from './Summary'
import { completeRanking, noSlots, tapThing, totalPoints, type Slots } from './table'
import { findTopic, shownThings } from './topics'
import '../../core/ui/game.css'
import './gschmackssach.css'

export function GschmackssachGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => gschmackssachApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  const game = snapshot?.game
  const step = String(game?.step)
  const hostConfirm = useConfirm(String(game?.phase === 'game_over'))
  // Remembers which screen it belongs to, so that it doesn't outlive a swap.
  const [picked, setPicked] = useState<{ step: string; slots: Slots }>()

  if (!snapshot || !game) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const { rounds, own_ranking } = snapshot
  const isHost = room.host_id === userId
  const me = game.player_ids[1] === userId ? 1 : 0
  const partnerId = game.player_ids[1 - me]!
  const partner = players.find((p) => p.user_id === partnerId)?.name ?? s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)

  const over = game.phase === 'game_over'
  const mine = game.subject_id === userId
  const ready = game.ready[me]
  const otherReady = game.ready[1 - me]
  const topic = findTopic(snapshot.topic_id)
  const slots: Slots = own_ranking ?? (picked?.step === step ? picked.slots : noSlots(game.size))
  const ranking = completeRanking(slots)
  const revealed = game.phase === 'reveal' ? rounds.at(-1) : undefined

  return (
    <>
      <div className="gs">
        {!over && (
          <p className="gs-progress muted">
            <span>{s.round(game.round)}</span>
            <span>{s.points(totalPoints(rounds))}</span>
          </p>
        )}

        {!over && !topic && <p className="banner">{s.oldApp}</p>}

        {game.phase === 'ranking' && topic && (
          <>
            <section className={`gs-role${mine ? ' mine' : ''}`}>
              <p className="role">{mine ? s.yourTaste : s.guessTitle(partner)}</p>
              <p>{mine ? s.yourTasteHelp(partner) : s.guessHelp(partner)}</p>
            </section>

            <section className="card stack">
              <h2 className="center">{topic.title}</h2>
              {game.swapped_by && (
                <p className="muted center" role="status">
                  {game.swapped_by === userId ? s.youSwapped : s.swapped(partner)}
                </p>
              )}
              <Sorter
                topic={topic}
                things={shownThings(game.size)}
                slots={slots}
                onTap={
                  ready || busy
                    ? undefined
                    : (thing) => setPicked({ step, slots: tapThing(slots, thing) })
                }
              />
              {ready ? (
                <p className="muted center" role="status">
                  {s.waitingFor(partner)}
                </p>
              ) : (
                <>
                  <p className="muted center gs-hint">
                    {slots.some((thing) => thing !== null) ? s.tapAgain : s.tapHint}
                  </p>
                  {otherReady && (
                    <p className="center" role="status">
                      <strong>{s.otherDone(partner)}</strong>
                    </p>
                  )}
                  <button
                    type="button"
                    className="button"
                    disabled={busy || !ranking}
                    onClick={() => act(() => actions.rank(ranking!))}
                  >
                    {s.done}
                  </button>
                </>
              )}
            </section>

            {!ready && !otherReady && snapshot.can_swap && (
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => act(actions.swap)}
              >
                {s.swap}
              </button>
            )}
          </>
        )}

        {revealed && topic && (
          <>
            {revealed.points === game.size * 2 && <Confetti key={revealed.round_no} />}
            <Reveal topic={topic} round={revealed} mine={mine} partner={partner} />
            {otherReady && !ready && (
              <p className="muted center" role="status">
                {s.otherNext(partner)}
              </p>
            )}
            <button
              type="button"
              className="button"
              disabled={busy || ready}
              onClick={() => act(actions.next)}
            >
              {ready ? s.nextWaiting(partner) : s.next}
            </button>
          </>
        )}

        {over && (
          <>
            {!game.left_early && <Confetti />}
            <Summary
              rounds={rounds}
              maxPerRound={game.size * 2}
              leftEarly={game.left_early}
              userId={userId}
              partner={partner}
            />
            {isHost ? (
              <>
                <button
                  type="button"
                  className="button"
                  disabled={busy || players.length < 2}
                  onClick={() => act(() => gschmackssachApi.start(room.id))}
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
