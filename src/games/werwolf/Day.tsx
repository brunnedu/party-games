import type { Player } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { useHold } from '../../core/ui/useHold'
import type { DeathEvent } from './api'
import { s } from './strings.de'
import type { ViewProps } from './view'

/** Everyone in the village, who is dead and, for the dead, what they were. */
export function Board({
  snapshot,
  players,
}: Pick<ViewProps, 'snapshot'> & { players: Player[] }) {
  const over = snapshot.game.phase === 'game_over'
  return (
    <ul className="ww-board">
      {players.map((player) => {
        const state = snapshot.players.find((p) => p.user_id === player.user_id)
        const dead = state ? !state.alive : false
        return (
          <li key={player.user_id} className={dead ? 'dead' : undefined}>
            <Avatar player={player} small />
            <span className="ww-board-name">{player.name}</span>
            <span className="muted">
              {state?.role && (dead || over) ? s.roles[state.role] : dead ? s.dead : ''}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Events({ events, nameOf }: { events: DeathEvent[]; nameOf: ViewProps['nameOf'] }) {
  return (
    <>
      {events.map((e) => (
        <p key={e.id} className="ww-event">
          {s.died(nameOf(e.id), s.roles[e.role], e.cause)}
        </p>
      ))}
    </>
  )
}

/** The own role, only while held down. */
export function Reveal({ snapshot, act, actions, busy, nameOf, userId }: ViewProps) {
  const { held, holdProps } = useHold()
  const me = snapshot.me
  if (!me) return null
  const done = snapshot.players.filter((p) => p.ready).length
  const mine = snapshot.players.find((p) => p.user_id === userId)
  const others = snapshot.players.filter((p) => p.role === 'werewolf' && p.user_id !== userId)

  return (
    <>
      <button type="button" className="card center stack ww-role hold-button" {...holdProps}>
        {held ? (
          <>
            <span className="muted">{s.youAre}</span>
            <span className={`ww-role-name ${me.role}`}>{s.roles[me.role]}</span>
            <span>{s.roleHelp[me.role]}</span>
            {me.role === 'werewolf' && (
              <span>
                <strong>{s.otherWolves}: </strong>
                {others.length ? others.map((p) => nameOf(p.user_id)).join(', ') : s.noOtherWolves}
              </span>
            )}
          </>
        ) : (
          <>
            <span className="ww-role-icon" aria-hidden>
              🤫
            </span>
            <strong>{s.holdToReveal}</strong>
            <span className="muted">{s.holdWarning}</span>
          </>
        )}
      </button>
      <p className="muted center">{s.nightRules}</p>
      <button
        type="button"
        className="button"
        disabled={busy || mine?.ready}
        onClick={() => act(actions.ready)}
      >
        {s.seenRole}
      </button>
      <p className="muted center" role="status">
        {s.waitingForRoles(done, snapshot.players.length)}
      </p>
    </>
  )
}

export function Day({ snapshot, act, actions, busy, nameOf }: ViewProps) {
  const { game, me } = snapshot
  return (
    <section className="card stack">
      <h2 className="center">{s.dayTitle(game.day)}</h2>
      {game.events.length ? (
        <Events events={game.events} nameOf={nameOf} />
      ) : (
        <p className="ww-event">{s.nobodyDied}</p>
      )}
      <p className="muted center">{me?.alive ? s.discuss : s.youAreOut}</p>
      {me?.alive && (
        <button type="button" className="button" disabled={busy} onClick={() => act(actions.toVote)}>
          {s.toVote}
        </button>
      )}
    </section>
  )
}

export function Vote({ snapshot, act, actions, busy, nameOf, userId }: ViewProps) {
  const { game, me } = snapshot
  const alive = snapshot.players.filter((p) => p.alive)
  const options = alive.filter(
    (p) => p.user_id !== userId && (!game.candidates || game.candidates.includes(p.user_id)),
  )
  return (
    <section className="card stack">
      <h2 className="center">{game.runoff ? s.runoffTitle : s.voteTitle}</h2>
      {me?.alive && !me.my_vote ? (
        <ul className="ww-vote">
          {options.map((p) => (
            <li key={p.user_id}>
              <button
                type="button"
                className="ww-vote-option"
                disabled={busy}
                onClick={() => act(() => actions.vote(p.user_id))}
              >
                {nameOf(p.user_id)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        me?.my_vote && <p className="center">{s.yourVote(nameOf(me.my_vote))}</p>
      )}
      <p className="muted center" role="status">
        {s.voted(game.voted.length, alive.length)} {s.voteSecret}
      </p>
    </section>
  )
}

export function VoteResult({ snapshot, act, actions, busy, nameOf }: ViewProps) {
  const { game } = snapshot
  const log = Object.entries(game.vote_log)
  const tally = new Map<string, number>()
  for (const [, target] of log) tally.set(target, (tally.get(target) ?? 0) + 1)

  return (
    <section className="card stack">
      <h2 className="center">{s.voteResult}</h2>
      <ul className="ww-log">
        {log.map(([voter, target]) => (
          <li key={voter}>{s.votedFor(nameOf(voter), nameOf(target))}</li>
        ))}
      </ul>
      <ul className="ww-log">
        {[...tally].sort((a, b) => b[1] - a[1]).map(([target, n]) => (
          <li key={target}>
            <strong>{s.votesFor(nameOf(target), n)}</strong>
          </li>
        ))}
      </ul>
      {game.vote_outcome === 'eliminated' && game.events[0] ? (
        <p className="ww-event">{s.eliminated(nameOf(game.events[0].id), s.roles[game.events[0].role])}</p>
      ) : game.vote_outcome === 'runoff' ? (
        <p className="ww-event">{s.runoff}</p>
      ) : (
        <p className="ww-event">{s.nobodyLeaves}</p>
      )}
      <button type="button" className="button" disabled={busy} onClick={() => act(actions.next)}>
        {s.next}
      </button>
    </section>
  )
}

export function Hunter({ snapshot, act, actions, busy, nameOf, userId }: ViewProps) {
  const me = snapshot.me
  const mine = me?.role === 'hunter' && !me.alive
  const hunter = snapshot.players.find((p) => p.role === 'hunter')
  return (
    <section className="card stack">
      <h2 className="center">{s.hunterTitle}</h2>
      {mine ? (
        <>
          <p className="center">{s.hunterYou}</p>
          <ul className="ww-vote">
            {snapshot.players
              .filter((p) => p.alive && p.user_id !== userId)
              .map((p) => (
                <li key={p.user_id}>
                  <button
                    type="button"
                    className="ww-vote-option"
                    disabled={busy}
                    onClick={() => act(() => actions.hunter(p.user_id))}
                  >
                    {nameOf(p.user_id)}
                  </button>
                </li>
              ))}
          </ul>
        </>
      ) : (
        <p className="muted center" role="status">
          {s.hunterWaiting(hunter ? nameOf(hunter.user_id) : s.someone)}
        </p>
      )}
    </section>
  )
}

export function Over({
  snapshot,
  players,
  isHost,
  busy,
  onAgain,
  onLobby,
}: Pick<ViewProps, 'snapshot' | 'isHost' | 'busy'> & {
  players: Player[]
  onAgain: () => void
  onLobby: () => void
}) {
  const { game } = snapshot
  return (
    <>
      <section className="card center stack">
        <p className="result-headline">{s.over}</p>
        <p>
          {game.left_early
            ? s.endedEarly
            : game.winner === 'village'
              ? s.villageWins
              : s.wolvesWin}
        </p>
        {game.events.length > 0 && (
          <Events events={game.events} nameOf={(id) => players.find((p) => p.user_id === id)?.name ?? s.someone} />
        )}
      </section>
      <section className="card stack">
        <h2>{s.allRoles}</h2>
        <Board snapshot={snapshot} players={players} />
      </section>
      {isHost ? (
        <>
          <button type="button" className="button" disabled={busy || players.length < 5} onClick={onAgain}>
            {s.again}
          </button>
          <button type="button" className="button secondary" disabled={busy} onClick={onLobby}>
            {s.toLobby}
          </button>
        </>
      ) : (
        <p className="muted center">{s.waitingForRematch}</p>
      )}
    </>
  )
}
