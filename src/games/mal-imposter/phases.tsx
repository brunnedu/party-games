// One component per phase of a round.
import { useEffect, useRef, useState } from 'react'
import type { Player, Room } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import { Confetti } from '../../core/ui/Confetti'
import { InviteBanner } from '../../core/ui/Invite'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { AvatarProgress, Waiting } from '../../core/ui/Waiting'
import type { RoundActions, Snapshot, Vote } from './api'
import { Board } from './Board'
import { SecretCard } from './SecretCard'
import { s } from './strings.de'

export interface PhaseProps {
  snapshot: Snapshot
  room: Room
  players: Player[]
  userId: string
  nameOf: (id: string) => string
  playerOf: (id: string) => Player | undefined
  isHost: boolean
  actions: RoundActions
  busy: boolean
  run: (action: () => Promise<unknown>) => void
}

/** Remounted for every turn, which discards a line that wasn't sent. */
export function Drawing({ snapshot, userId, nameOf, actions, busy, run }: PhaseProps) {
  const { game, lines } = snapshot
  const drawerId = game.turns[game.turn_no - 1] ?? ''
  const mine = drawerId === userId
  const [pending, setPending] = useState<number[]>()
  // Which of their lines the current player is on.
  const lineNo = game.turns.slice(0, game.turn_no).filter((id) => id === drawerId).length
  const nextId = game.turns[game.turn_no]
  const belowDrawing = useRef<HTMLDivElement>(null)
  // On a low screen, scroll just far enough to show what is under the drawing,
  // so that the buttons aren't missed.
  useEffect(() => {
    if (mine) belowDrawing.current?.scrollIntoView({ block: 'nearest' })
  }, [mine, pending])

  return (
    <>
      <SecretCard snapshot={snapshot} />
      <div className={mine ? 'turn-banner mine' : 'turn-banner'} aria-live="polite">
        <p className="role">{mine ? s.yourTurn : s.theirTurn(nameOf(drawerId))}</p>
        <p className="muted">
          {s.lineNo(lineNo)}
          {nextId && ` · ${nextId === userId ? s.youAreNext : s.next(nameOf(nextId))}`}
        </p>
      </div>
      <Board
        game={game}
        lines={lines}
        nameOf={nameOf}
        currentId={drawerId}
        penId={userId}
        pending={pending}
        onLine={mine && !pending && !busy ? setPending : undefined}
      >
        {mine && (
          <div className="stack below-drawing" ref={belowDrawing}>
            {pending ? (
              <>
                <div className="line-actions">
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => setPending(undefined)}
                  >
                    {s.redo}
                  </button>
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => run(() => actions.draw(game.turn_no, pending))}
                  >
                    {s.keep}
                  </button>
                </div>
                <p className="muted center">{s.onlyYouSee}</p>
              </>
            ) : (
              <p className="muted center">{s.drawHelp}</p>
            )}
          </div>
        )}
      </Board>
    </>
  )
}

function VoteList({
  votes,
  nameOf,
  playerOf,
}: { votes: Vote[] } & Pick<PhaseProps, 'nameOf' | 'playerOf'>) {
  return (
    <ul className="player-list">
      {votes.map((v) => (
        <li key={`${v.vote_no}:${v.voter_id}`}>
          <Avatar player={playerOf(v.voter_id)} small />
          <span>{s.votedLine(nameOf(v.voter_id), nameOf(v.target_id))}</span>
        </li>
      ))}
    </ul>
  )
}

export function Voting({ snapshot, userId, nameOf, playerOf, ...props }: PhaseProps) {
  const { actions, busy, run } = props
  const { game, lines, votes } = snapshot
  const runoff = game.vote_no > 1
  const own = votes.find((v) => v.vote_no === game.vote_no && v.voter_id === userId)
  const [selected, setSelected] = useState(own?.target_id)
  const participates = game.player_ids.includes(userId)
  const options = game.player_ids.filter(
    (id) =>
      id !== userId &&
      (game.candidate_ids.length === 0 || game.candidate_ids.includes(id)),
  )
  const changed = selected !== undefined && selected !== own?.target_id

  return (
    <>
      <SecretCard snapshot={snapshot} />
      <Board game={game} lines={lines} nameOf={nameOf} penId={userId} />
      <section className="card stack">
        <h2>{runoff ? s.runoffTitle : s.voteTitle}</h2>
        <p className="muted">{runoff ? s.runoffHelp : s.voteHelp}</p>
        {participates && (
          <>
            <ul className="mal-vote-options">
              {options.map((id) => (
                <li key={id}>
                  <button
                    className="mal-vote-option"
                    aria-pressed={selected === id}
                    onClick={() => setSelected(id)}
                  >
                    <Avatar player={playerOf(id)} />
                    <span className="player-name">{nameOf(id)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {own && <p className="center">{s.votedFor(nameOf(own.target_id))}</p>}
            <button
              className="button"
              disabled={busy || !changed || !options.includes(selected)}
              onClick={() => run(() => actions.vote(game.vote_no, selected!))}
            >
              {own ? s.changeVote : s.vote}
            </button>
          </>
        )}
      </section>
      <AvatarProgress ids={game.player_ids} doneIds={game.voted_ids} playerOf={playerOf} />
      <p className="muted center" aria-live="polite">
        {s.votesIn(game.voted_ids.length, game.player_ids.length)}
      </p>
      {runoff && (
        <section className="card">
          <h2>{s.firstVote}</h2>
          <VoteList
            votes={votes.filter((v) => v.vote_no === 1)}
            nameOf={nameOf}
            playerOf={playerOf}
          />
        </section>
      )}
    </>
  )
}

export function Guessing({ snapshot, room, userId, nameOf, playerOf, ...props }: PhaseProps) {
  const { actions, busy, run } = props
  const { game, lines } = snapshot
  const imposter = game.imposter_id ?? ''
  const isImposter = imposter === userId
  // The same rule as in the database.
  const judgeId = (room.host_id !== imposter ? room.host_id : game.deputy_id) ?? ''
  const isJudge = judgeId === userId
  const judge = nameOf(judgeId)
  const revealed = game.word !== null
  // An open question is outdated once the word is out.
  const confirm = useConfirm(String(revealed))

  return (
    <>
      <section className="card center secret">
        <Avatar player={playerOf(imposter)} />
        <p className="result-headline">{s.caught(nameOf(imposter))}</p>
        {revealed ? (
          <>
            <p className="muted">{s.theWordWas}</p>
            <p className="secret-word">{game.word}</p>
            <p className="muted">
              {isJudge ? s.judgeNow(nameOf(imposter)) : s.waitingForVerdict(judge)}
            </p>
          </>
        ) : (
          <p>
            {isImposter
              ? s.sayGuess(judge)
              : isJudge
                ? s.revealAfterGuess(nameOf(imposter))
                : s.listen(nameOf(imposter), judge)}
          </p>
        )}
      </section>
      {isJudge &&
        (revealed ? (
          <div className="line-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                confirm.ask(s.confirmWrong, () => run(() => actions.judgeGuess(false)))
              }
            >
              {s.wrong}
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() =>
                confirm.ask(s.confirmRight, () => run(() => actions.judgeGuess(true)))
              }
            >
              {s.right}
            </button>
          </div>
        ) : (
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              confirm.ask(s.confirmReveal(nameOf(imposter)), () => run(actions.revealWord))
            }
          >
            {s.revealWord}
          </button>
        ))}
      {/* Hidden here too: the imposter may be sitting close. */}
      {!revealed && !isImposter && <SecretCard snapshot={snapshot} />}
      <Board game={game} lines={lines} nameOf={nameOf} penId={userId} />
      {confirm.dialog}
    </>
  )
}

export function RoundResult({
  snapshot,
  room,
  players,
  userId,
  nameOf,
  playerOf,
  isHost,
  actions,
  busy,
  run,
}: PhaseProps) {
  const { game, lines, votes, scores } = snapshot
  const confirm = useConfirm()
  const outcome = game.outcome ?? 'cancelled'
  const imposter = game.imposter_id ?? ''
  const isImposter = imposter === userId
  const played = game.player_ids.includes(userId)
  // Did things go well for the person looking at this screen?
  const imposterScored = outcome === 'escaped' || outcome === 'caught_guessed'
  const iScored = outcome !== 'cancelled' && played && isImposter === imposterScored
  const tone = !played || outcome === 'cancelled' ? '' : iScored ? 'correct' : 'wrong'
  const finalVotes = votes.filter((v) => v.vote_no === Math.max(...votes.map((x) => x.vote_no)))

  return (
    <>
      {iScored && <Confetti />}
      <section className={`card center result ${tone}`}>
        <Avatar player={playerOf(imposter)} />
        <p className="result-headline">{s.outcome[outcome]}</p>
        <p>
          <strong>{s.wasImposter(nameOf(imposter))}</strong>
        </p>
        {game.accused_id && game.accused_id !== imposter && (
          <p>{s.accused(nameOf(game.accused_id))}</p>
        )}
        <p className="muted">{s.theWordWas}</p>
        <p className="secret-word">{game.word}</p>
        <p className="muted">{s.points[outcome](nameOf(imposter))}</p>
        {!played && <p className="muted">{s.watching}</p>}
      </section>
      <Board game={game} lines={lines} nameOf={nameOf} penId={userId} />
      <section className="card">
        <h2>{s.scores}</h2>
        <Scoreboard players={players} scores={scores} userId={userId} />
      </section>
      {finalVotes.length > 0 && (
        <details className="card">
          <summary>{s.votes}</summary>
          <VoteList votes={finalVotes} nameOf={nameOf} playerOf={playerOf} />
        </details>
      )}
      <InviteBanner room={room} text={s.joinNow(room.code)} />
      {isHost ? (
        <>
          <button className="button" disabled={busy} onClick={() => run(actions.nextRound)}>
            {s.nextRound}
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => confirm.ask(s.confirmEndGame, () => run(actions.endGame))}
          >
            {s.endGame}
          </button>
        </>
      ) : (
        <Waiting icon="⏳">{s.waitingForNext}</Waiting>
      )}
      {confirm.dialog}
    </>
  )
}
