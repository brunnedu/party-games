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
import { gspaengschtliApi, stepActions } from './api'
import { Board, type Cell } from './Board'
import { s } from './strings.de'
import {
  escaper,
  EXIT_COLUMNS,
  homeSquares,
  randomGood,
  seats,
  targets,
  turned,
} from './table'
import { Tally } from './Tally'
import '../../core/ui/game.css'
import './gspaengschtli.css'

export function GspaengschtliGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => gspaengschtliApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  const game = snapshot?.game
  const step = String(game?.step)
  // An open question about a draw is outdated once the offer or the board changes.
  const drawConfirm = useConfirm(`${step}:${game?.draw_offer}`)
  const hostConfirm = useConfirm(String(game?.phase === 'game_over'))
  // Both remember which board they belong to, so that they don't outlive it.
  const [picked, setPicked] = useState<{ step: string; good: number[] }>()
  const [selection, setSelection] = useState<{ step: string; pieceId: number }>()

  if (!snapshot || !game) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const { pieces, kinds } = snapshot
  const isHost = room.host_id === userId
  const { me, other, partnerId } = seats(game, userId)
  const partner = players.find((p) => p.user_id === partnerId)?.name ?? s.unknownPlayer
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)

  const setup = game.phase === 'setup'
  const over = game.phase === 'game_over'
  const myTurn = game.phase === 'play' && game.turn === userId
  const ready = game.ready[me]
  const home = homeSquares(pieces, userId)
  const good = !setup
    ? []
    : ready
      ? pieces.filter((p) => kinds[p.piece_id] === 'good' && p.owner === userId).map((p) => p.square)
      : picked?.step === step
        ? picked.good
        : []
  const pick = (next: number[]) => setPicked({ step, good: next })

  const selected =
    myTurn && selection?.step === step
      ? pieces.find((p) => p.piece_id === selection.pieceId)
      : undefined
  const reachable = selected ? targets(pieces, selected) : []
  const lastMove = setup ? null : game.last_move

  const cells: Cell[] = Array.from({ length: 36 }, (_, viewSquare) => {
    const square = turned(viewSquare, me)
    const piece = pieces.find((p) => p.square === square)
    const mine = piece?.owner === userId
    const kind = piece && kinds[piece.piece_id]

    if (setup && home.includes(square)) {
      const isGood = good.includes(square)
      return {
        // Until 4 are chosen, the others are still open.
        ghost: isGood ? 'good' : good.length === 4 ? 'bad' : null,
        mine: true,
        start: true,
        onTap:
          !ready && !busy && (isGood || good.length < 4)
            ? () => pick(isGood ? good.filter((g) => g !== square) : [...good, square])
            : undefined,
      }
    }

    const isTarget = reachable.includes(square)
    let onTap: (() => void) | undefined
    if (myTurn && !busy) {
      if (isTarget) {
        // One tap moves.
        onTap = () => act(() => actions.move(selected!.square, square))
      } else if (mine) {
        onTap = () =>
          setSelection(selected === piece ? undefined : { step, pieceId: piece!.piece_id })
      } else if (selected) {
        onTap = () => setSelection(undefined)
      }
    }
    return {
      ghost: piece ? (kind ?? 'hidden') : null,
      mine,
      selected: Boolean(piece && selected === piece),
      target: isTarget,
      lastFrom: lastMove?.from === square,
      lastTo: lastMove?.to === square,
      revealed: Boolean(over && piece && !mine && kind),
      onTap,
    }
  })

  const exitPieces = EXIT_COLUMNS.map((column) => escaper(snapshot, userId, column))
  const exits = exitPieces.map((piece) =>
    piece && !busy ? () => act(() => actions.escape(piece.square)) : undefined,
  )

  let status
  if (over && game.outcome) {
    const { winner, reason } = game.outcome
    const won = winner === userId
    const headline = winner ? (won ? s.won : s.lost) : reason === 'draw' ? s.drawn : s.over
    status = (
      <div className="gsp-status">
        {won && <Confetti />}
        <section
          className={`card center stack result gsp-result ${winner ? (won ? 'correct' : 'wrong') : ''}`}
        >
          <p className="result-headline">{headline}</p>
          <p>{s.reason(reason, won, partner)}</p>
        </section>
      </div>
    )
  } else {
    let title: string
    let lines: string[]
    let news = false
    if (setup) {
      title = ready ? s.waitingTitle : s.chooseTitle
      lines = ready
        ? [s.waitingFor(partner)]
        : [s.chosen(good.length), ...(game.ready[other] ? [s.partnerReady(partner)] : [])]
    } else {
      title = myTurn ? s.yourTurn : s.turnOf(partner)
      news = Boolean(lastMove?.captured)
      lines = lastMove?.captured
        ? [
            lastMove.by === userId
              ? s.youTook(lastMove.captured, partner)
              : s.tookYours(lastMove.captured, partner),
          ]
        : myTurn
          ? [s.moveRule]
          : []
    }
    status = (
      <div className={`gsp-status gsp-turn${news ? ' news' : ''}`} role="status">
        <strong>{title}</strong>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="gsp">
        {status}

        {!setup && (
          <Tally
            className="gsp-top"
            label={s.takenBy(partner)}
            good={game.took_good[other]}
            bad={game.took_bad[other]}
          />
        )}

        <Board cells={cells} exits={exits} />

        {!setup && (
          <Tally
            className="gsp-bottom"
            label={s.takenByYou}
            good={game.took_good[me]}
            bad={game.took_bad[me]}
          />
        )}

        <div className="gsp-panel">
          {setup &&
            (ready ? (
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => {
                  // Keep the setup to change, also after a reload.
                  pick(good)
                  act(actions.unready)
                }}
              >
                {s.change}
              </button>
            ) : (
              <>
                <div className="gsp-row">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() => pick(randomGood(home))}
                  >
                    {s.random}
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={busy || good.length !== 4}
                    onClick={() => act(() => actions.ready(good))}
                  >
                    {s.ready}
                  </button>
                </div>
                <p className="muted center">{s.chooseHint}</p>
              </>
            ))}

          {game.draw_offer && game.draw_offer !== userId && !over && (
            <section className="banner" role="status">
              <strong>{s.offer(partner)}</strong>
              {myTurn && <span>{s.offerHelp}</span>}
              <div className="gsp-row">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => act(actions.clearDraw)}
                >
                  {s.decline}
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => drawConfirm.ask(s.confirmAccept, () => act(actions.acceptDraw))}
                >
                  {s.accept}
                </button>
              </div>
            </section>
          )}

          {myTurn && (
            <p className="muted center">
              {exitPieces.some(Boolean) ? s.exitOpen : selected ? s.tapTarget : s.tapOwn}
            </p>
          )}
          <ErrorMessage>{error}</ErrorMessage>

          {game.phase === 'play' &&
            (game.draw_offer === null ? (
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => act(actions.offerDraw)}
              >
                {s.offerDraw}
              </button>
            ) : (
              game.draw_offer === userId && (
                <p className="muted center">
                  {s.offered(partner)}{' '}
                  <button
                    type="button"
                    className="link-button"
                    disabled={busy}
                    onClick={() => act(actions.clearDraw)}
                  >
                    {s.withdraw}
                  </button>
                </p>
              )
            ))}

          {over && (
            <>
              {cells.some((c) => c.revealed) && (
                <p className="muted center">{s.revealed(partner)}</p>
              )}
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="button"
                    disabled={busy || players.length < 2}
                    onClick={() => act(() => gspaengschtliApi.start(room.id))}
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
        </div>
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
      {drawConfirm.dialog}
      {hostConfirm.dialog}
    </>
  )
}
