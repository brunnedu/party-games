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
import { doppelagentApi, stepActions } from './api'
import { Board } from './Board'
import { ClueForm } from './ClueForm'
import { History } from './History'
import { HoldButton } from './HoldButton'
import { s } from './strings.de'
import { cardsOf, isGiving, mayGiveClue, mayGuess, mayStop, seats } from './table'
import '../../core/ui/game.css'
import './doppelagent.css'

export function DoppelagentGame({ room, players, userId, online, refresh }: GameViewProps) {
  // Every change bumps room.version, which re-loads the game.
  const query = useQuery(() => doppelagentApi.snapshot(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const snapshot = query.data
  const game = snapshot?.game
  const step = String(game?.step)
  // An open question about a guess is outdated after any change.
  const guessConfirm = useConfirm(step)
  const hostConfirm = useConfirm(String(game?.phase === 'game_over'))
  // Both remember what they belong to, so that they don't outlive it.
  const [picked, setPicked] = useState<{ step: string; position: number }>()
  const [keyChoice, setKeyChoice] = useState<{ giving: boolean; show: boolean }>()
  const [endKey, setEndKey] = useState<string>()

  if (!snapshot || !game) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  const isHost = room.host_id === userId
  const { me, other, partnerId } = seats(game, userId)
  const nameOf = (id: string) =>
    id === userId ? s.you : (players.find((p) => p.user_id === id)?.name ?? s.unknownPlayer)
  const partner = nameOf(partnerId)
  const actions = stepActions(room.id, game.step)
  const act = (action: () => Promise<unknown>) => void run(action)

  const over = game.phase === 'game_over'
  const cards = cardsOf(game, snapshot.guesses)
  const foundCount = cards.filter((c) => c.found).length
  const guessing = mayGuess(game, userId)
  const giving = isGiving(game, userId)
  // Shown while giving clues, hidden while guessing, unless asked otherwise.
  const showKey = keyChoice?.giving === giving ? keyChoice.show : giving
  const shownKeyOwner = over ? (endKey ?? userId) : userId
  const shownKey = over || showKey ? snapshot.keys[shownKeyOwner] : undefined

  const selected = guessing && picked?.step === step ? picked.position : null
  const selectedWord = selected === null ? null : game.words[selected - 1]!
  const guess = (position: number) => act(() => actions.guess(position))

  const turn = game.turns - game.turns_left + 1
  const clue = snapshot.clues.find((c) => c.turn_no === turn)
  const lastGuess = snapshot.guesses.at(-1)

  let panel
  if (game.phase === 'clue') {
    panel = mayGiveClue(game, userId) ? (
      <section className="card stack doppel-panel-card">
        <strong>{game.giver === null ? s.firstClue : s.yourClue}</strong>
        <ClueForm
          // A new turn starts with an empty form.
          key={turn}
          busy={busy}
          onTyped={(word, number) => act(() => actions.typedClue(word, number))}
          partner={partner}
        />
      </section>
    ) : (
      <section className="card doppel-panel-card">
        <p className="muted">{s.waitingForClue(partner)}</p>
      </section>
    )
  } else if (game.phase === 'guess') {
    const mine = game.giver === userId
    panel = (
      <section className="card stack doppel-panel-card">
        {clue && (
          <div>
            <p className="muted">{mine ? s.yourOwnClue : s.clueOf(partner)}</p>
            {clue.word === null ? (
              <p>
                <strong>{mine ? s.youSpoke : s.spokenClueFrom(partner)}</strong>
              </p>
            ) : (
              <p className="doppel-clue">{s.typed(clue.word, clue.number!)}</p>
            )}
          </div>
        )}
        {mine && <p className="muted">{s.partnerGuesses(partner)}</p>}
      </section>
    )
  } else if (game.phase === 'sudden_death') {
    panel = (
      <section className="card doppel-panel-card">
        <p>
          <strong>{guessing ? s.suddenGuess : s.suddenWait(partner)}</strong>
        </p>
      </section>
    )
  }

  return (
    <>
      <div className="doppel">
        {over && game.outcome ? (
          <div className="doppel-status">
            {game.outcome.won && <Confetti />}
            <section
              className={`card center stack result ${game.outcome.won ? 'correct' : 'wrong'}`}
            >
              <p className="result-headline">{game.outcome.won ? s.won : s.lost}</p>
              <p>{s.reasons[game.outcome.reason]}</p>
              {game.outcome.won && game.turns_left > 0 && (
                <p className="muted">{s.turnsUsed(turn, game.turns)}</p>
              )}
              <p className="muted">{s.foundCount(foundCount)}</p>
            </section>
          </div>
        ) : (
          <div className="doppel-status status-bar">
            <strong>
              {game.phase === 'sudden_death' ? s.suddenDeath : s.turnsLeft(game.turns_left)}
            </strong>
            <span>{s.foundCount(foundCount)}</span>
          </div>
        )}

        <Board
          cards={cards}
          shownKey={shownKey}
          userId={userId}
          selected={selected}
          canPick={(card) => guessing && !card.found && !card.triedBy.includes(userId)}
          onPick={(position) => setPicked({ step, position })}
        />

        <div className="doppel-panel">
          {!over && panel}
          {/* Before the first clue, only once a word is picked: either may give it. */}
          {guessing && (game.phase !== 'clue' || game.giver !== null || selected !== null) && (
            <HoldButton
              word={selectedWord}
              disabled={busy}
              onHeld={() => selected !== null && guess(selected)}
              onActivate={() =>
                selected !== null &&
                guessConfirm.ask(s.confirmGuess(selectedWord!), () => guess(selected))
              }
            />
          )}
          {game.phase === 'guess' && guessing && (
            <>
              <button
                type="button"
                className="button secondary"
                disabled={busy || !mayStop(snapshot, userId)}
                onClick={() => act(actions.stop)}
              >
                {s.stop}
              </button>
              {!mayStop(snapshot, userId) && <p className="muted center">{s.stopHelp}</p>}
            </>
          )}
          <ErrorMessage>{error}</ErrorMessage>

          {lastGuess && !over && (
            <p className="doppel-last" role="status">
              {s.lastGuess(
                nameOf(lastGuess.user_id),
                game.words[lastGuess.position - 1]!,
                s.results[lastGuess.result],
              )}
            </p>
          )}
          {!over && (game.done[me] || game.done[other]) && (
            <p className="banner">
              {game.done[me] ? s.yourWordsDone(partner) : s.partnerWordsDone(partner)}
            </p>
          )}

          {over ? (
            <>
              <p className="muted center">{s.endKeys}</p>
              <div className="tabs" role="group">
                {[userId, partnerId].map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={shownKeyOwner === id}
                    onClick={() => setEndKey(id)}
                  >
                    {id === userId ? s.myKey : s.keyOf(partner)}
                  </button>
                ))}
              </div>
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="button"
                    disabled={busy || players.length < 2}
                    onClick={() => act(() => doppelagentApi.start(room.id))}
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
          ) : (
            <button
              type="button"
              className="link-button"
              onClick={() => setKeyChoice({ giving, show: !showKey })}
            >
              {showKey ? s.hideKey : s.showKey}
            </button>
          )}
        </div>
      </div>

      <History snapshot={snapshot} nameOf={nameOf} />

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
      {guessConfirm.dialog}
      {hostConfirm.dialog}
    </>
  )
}
