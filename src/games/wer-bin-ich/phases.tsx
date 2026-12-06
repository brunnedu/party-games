import type { Player } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { Confetti } from '../../core/ui/Confetti'
import type { RoundActions, Snapshot } from './api'
import { Characters } from './Characters'
import { Notes } from './Notes'
import { s } from './strings.de'

export interface PhaseProps {
  roomId: string
  snapshot: Snapshot
  players: Player[]
  userId: string
  isHost: boolean
  nameOf: (id: string) => string
  actions: RoundActions
  busy: boolean
  /** Resolves to whether it worked. */
  run: (action: () => Promise<unknown>) => Promise<boolean>
  askGiveUp: () => void
}

function Others({ snapshot, players, userId, nameOf, actions, busy, run }: PhaseProps) {
  return (
    <Characters
      players={players.filter((p) => p.user_id !== userId)}
      entries={snapshot.entries}
      nameOf={nameOf}
      canChange={snapshot.game.phase === 'writing'}
      busy={busy}
      onSet={(id, character, before) => run(() => actions.set(id, character, before))}
      onRemove={(id) => void run(() => actions.remove(id))}
    />
  )
}

export function Writing(props: PhaseProps) {
  const { snapshot, players, userId, isHost, nameOf, actions, busy, run } = props
  const own = snapshot.entries.find((e) => e.player_id === userId)
  const missing = players.filter((p) => !snapshot.entries.some((e) => e.player_id === p.user_id))
  return (
    <>
      <section className="card stack">
        <h2>{s.writingTitle}</h2>
        <p className="muted">{s.writingHelp}</p>
        <p>
          <strong>{own ? s.yoursReady : s.yoursMissing}</strong>
          {own && <span className="muted"> ({s.by(nameOf(own.author_id))})</span>}
        </p>
        <Others {...props} />
      </section>
      <p className="muted center">{missing.length ? s.missing(missing.length) : s.allSet}</p>
      {isHost ? (
        <button
          className="button"
          disabled={busy || missing.length > 0}
          onClick={() => void run(actions.begin)}
        >
          {s.begin}
        </button>
      ) : (
        <p className="muted center">{s.waitingForBegin}</p>
      )}
    </>
  )
}

export function Asking(props: PhaseProps) {
  const { roomId, snapshot, userId, nameOf, actions, busy, run, askGiveUp } = props
  const { entries, game } = snapshot
  const own = entries.find((e) => e.player_id === userId)
  // The solved ones come first, in order.
  const place = entries.findIndex((e) => e.player_id === userId) + 1
  return (
    <>
      {entries
        .filter((e) => e.claimed && !e.outcome && e.player_id !== userId)
        .map((e) => (
          <div key={e.player_id} className="banner center" role="alert">
            <p>
              <strong>{s.claims(nameOf(e.player_id))}</strong>
              <br />
              {e.character}
            </p>
            <div className="row">
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void run(() => actions.judge(e.player_id, false))}
              >
                {s.wrong}
              </button>
              <button
                className="button"
                disabled={busy}
                onClick={() => void run(() => actions.judge(e.player_id, true))}
              >
                {s.correct}
              </button>
            </div>
          </div>
        ))}

      <section className="card center secret">
        <p className="muted">{s.yourCharacter}</p>
        {!own ? (
          <p>{s.yoursMissing}</p>
        ) : own.outcome ? (
          <>
            <p className="wbi-own">{own.character}</p>
            <p>{own.outcome === 'solved' ? s.solvedAs(place) : s.gaveUp}</p>
          </>
        ) : (
          <>
            <p className="wbi-own">{s.secret}</p>
            {own.claimed ? (
              <>
                <p>{s.claimed}</p>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void run(() => actions.claim(false))}
                >
                  {s.takeBack}
                </button>
              </>
            ) : (
              <>
                <p className="muted">{s.askingHelp}</p>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => void run(() => actions.claim(true))}
                >
                  {s.claim}
                </button>
                <button className="link-button" disabled={busy} onClick={askGiveUp}>
                  {s.giveUp}
                </button>
              </>
            )}
          </>
        )}
      </section>

      {own && !own.outcome && (
        <Notes
          key={`${game.started_at}:${game.round_no}`}
          roomId={roomId}
          round={`${game.started_at}:${game.round_no}`}
        />
      )}

      <section className="card stack">
        <h2>{s.others}</h2>
        <Others {...props} />
      </section>
    </>
  )
}

export function Result({ snapshot, players, userId, isHost, nameOf, actions, busy, run }: PhaseProps) {
  const [first] = snapshot.entries
  return (
    <>
      {first?.outcome === 'solved' && first.player_id === userId && <Confetti />}
      <section className="card stack">
        <h2>{s.result}</h2>
        <ol className="wbi-list">
          {snapshot.entries.map((e, i) => (
            <li key={e.player_id}>
              <span className="muted">{e.outcome === 'solved' ? `${i + 1}.` : '–'}</span>
              <Avatar player={players.find((p) => p.user_id === e.player_id)} small />
              <div className="wbi-who">
                <span className="muted">{nameOf(e.player_id)}</span>
                <strong className="wbi-character">{e.character}</strong>
              </div>
              {e.outcome !== 'solved' && (
                <span className="tag">{e.outcome ? s.gaveUp : s.unsolved}</span>
              )}
            </li>
          ))}
        </ol>
      </section>
      {isHost ? (
        <button className="button" disabled={busy} onClick={() => void run(actions.nextRound)}>
          {s.nextRound}
        </button>
      ) : (
        <p className="muted center">{s.waitingForNext}</p>
      )}
    </>
  )
}
