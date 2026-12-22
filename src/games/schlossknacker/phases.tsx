import { useState } from 'react'
import type { Player } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import { Confetti } from '../../core/ui/Confetti'
import { Scoreboard } from '../../core/ui/Scoreboard'
import { CODE_LENGTH, COLOR_COUNT, MAX_GUESSES, type Lock, type Snapshot, type StepActions } from './api'
import { Code, CodeInput, Guesses, Hints, Legend } from './Pegs'
import { s } from './strings.de'

export interface PhaseProps {
  snapshot: Snapshot
  players: Player[]
  userId: string
  isHost: boolean
  nameOf: (id: string) => string
  actions: StepActions
  busy: boolean
  /** Resolves to whether it worked. */
  run: (action: () => Promise<unknown>) => Promise<boolean>
  askFill: () => void
}

const EMPTY: (number | null)[] = Array(CODE_LENGTH).fill(null)
const complete = (code: (number | null)[]): code is number[] => code.every((c) => c !== null)

export function Setting({ snapshot, userId, isHost, nameOf, actions, busy, run, askFill }: PhaseProps) {
  const { game, locks } = snapshot
  // In a circle there is one; a single maker's code goes to all the others.
  const mine = locks.filter((l) => l.setter_id === userId)
  const saved = mine[0]?.code ?? null
  const [draft, setDraft] = useState<(number | null)[]>(EMPTY)
  const [editing, setEditing] = useState(false)
  const missing = game.maker === 'player' ? 1 : locks.filter((l) => !l.ready).length
  const random = () =>
    setDraft(Array.from({ length: CODE_LENGTH }, () => Math.floor(Math.random() * COLOR_COUNT)))

  return (
    <>
      {mine.length > 0 ? (
        <section className="card stack center secret">
          <h2>{game.maker === 'player' ? s.makeForAll : s.makeFor(nameOf(mine[0]!.player_id))}</h2>
          {saved && !editing ? (
            <>
              <Code code={saved} />
              <button
                className="link-button"
                onClick={() => {
                  setDraft(saved)
                  setEditing(true)
                }}
              >
                {s.changeCode}
              </button>
            </>
          ) : (
            <>
              <p className="muted">{s.makeHelp}</p>
              <CodeInput value={draft} onChange={setDraft} />
              <button type="button" className="button secondary" onClick={random}>
                {s.random}
              </button>
              <button
                className="button"
                disabled={busy || !complete(draft)}
                onClick={() =>
                  void run(() => actions.setCode(draft as number[])).then((ok) => {
                    if (ok) setEditing(false)
                  })
                }
              >
                {s.lockCode}
              </button>
            </>
          )}
        </section>
      ) : (
        game.maker_id && <p className="center">{s.waitingForMaker(nameOf(game.maker_id))}</p>
      )}
      {(game.maker === 'circle' || mine.length === 0) && (
        <p className="muted center">{s.waitingForCodes(missing)}</p>
      )}
      {isHost && (
        <button className="button secondary" disabled={busy} onClick={askFill}>
          {s.fill}
        </button>
      )}
    </>
  )
}

function OwnLock({ lock, nameOf, actions, busy, run }: PhaseProps & { lock: Lock }) {
  const [draft, setDraft] = useState<(number | null)[]>(EMPTY)
  const guesses = lock.guesses ?? []
  const finished = lock.solved || lock.count >= MAX_GUESSES
  return (
    <section className="card stack center secret">
      <h2>{s.yourLock}</h2>
      {lock.setter_id && <p className="muted">{s.codeBy(nameOf(lock.setter_id))}</p>}
      {guesses.length > 0 && <Guesses guesses={guesses} />}
      {finished ? (
        <>
          <p>
            <strong>{lock.solved ? s.solved(lock.count) : s.failed}</strong>
          </p>
          {!lock.solved && lock.code && (
            <p className="lock-answer">
              {s.theCode} <Code code={lock.code} />
            </p>
          )}
          <p className="muted">{s.waitingForOthers}</p>
        </>
      ) : (
        <>
          <p className="muted">{s.guessNo(lock.count + 1, MAX_GUESSES)}</p>
          <CodeInput value={draft} onChange={setDraft} />
          <button
            className="button"
            disabled={busy || !complete(draft)}
            onClick={() =>
              void run(() => actions.guess(lock.count + 1, draft as number[])).then((ok) => {
                if (ok) setDraft(EMPTY)
              })
            }
          >
            {s.guess}
          </button>
          <Legend />
        </>
      )}
    </section>
  )
}

export function Guessing(props: PhaseProps) {
  const { snapshot, players, userId, nameOf } = props
  const own = snapshot.locks.find((l) => l.player_id === userId)
  const others = snapshot.locks.filter((l) => l.player_id !== userId)
  return (
    <>
      {own ? (
        <OwnLock {...props} lock={own} />
      ) : (
        <section className="card stack center secret">
          <p>{s.youMade}</p>
          {others[0]?.code && (
            <p className="lock-answer">
              {s.yourCode} <Code code={others[0].code} />
            </p>
          )}
        </section>
      )}
      <section className="card stack">
        <h2>{s.others}</h2>
        <ul className="lock-list">
          {others.map((l) => (
            <li key={l.player_id}>
              <Avatar player={players.find((p) => p.user_id === l.player_id)} small />
              <span className="lock-who">
                <strong>{nameOf(l.player_id)}</strong>
                <span className="muted">
                  {s.tries(l.count)}
                  {l.solved ? ` · ${s.done}` : l.count >= MAX_GUESSES ? ` · ${s.out}` : ''}
                </span>
              </span>
              {l.best && (
                <span className="lock-best">
                  <span className="muted">{s.best}</span>
                  <Hints exact={l.best.exact} near={l.best.near} />
                </span>
              )}
              {l.guesses && (l.guesses.length > 0 || l.code) && (
                <details>
                  <summary>{s.showGuesses}</summary>
                  {l.code && (
                    <p className="lock-answer">
                      {l.setter_id === userId ? s.yourCode : s.theCode} <Code code={l.code} />
                    </p>
                  )}
                  <Guesses guesses={l.guesses} />
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export function Result({ snapshot, players, userId, isHost, nameOf, actions, busy, run }: PhaseProps) {
  const { game, locks, scores } = snapshot
  const [first] = locks
  // Everyone cracked the same code, unless each got their own.
  const shared = game.maker !== 'circle' ? first?.code : null
  return (
    <>
      {first?.solved && first.player_id === userId && <Confetti />}
      <section className="card stack">
        <h2>{s.result}</h2>
        {shared && (
          <p className="lock-answer">
            {s.theCode} <Code code={shared} />
          </p>
        )}
        <ol className="lock-list">
          {locks.map((l, i) => (
            <li key={l.player_id}>
              <span className="muted">{l.solved ? `${i + 1}.` : '–'}</span>
              <Avatar player={players.find((p) => p.user_id === l.player_id)} small />
              <span className="lock-who">
                <strong>{nameOf(l.player_id)}</strong>
                <span className="muted">
                  {l.solved ? s.tries(l.count) : s.out}
                  {game.maker === 'circle' && l.setter_id && ` · ${s.codeBy(nameOf(l.setter_id))}`}
                </span>
              </span>
              <strong>{s.points(l.points)}</strong>
              <details>
                <summary>{s.showGuesses}</summary>
                {!shared && l.code && (
                  <p className="lock-answer">
                    {s.theCode} <Code code={l.code} />
                  </p>
                )}
                <Guesses guesses={l.guesses ?? []} />
              </details>
            </li>
          ))}
        </ol>
      </section>
      <section className="card stack">
        <h2>{s.total}</h2>
        <Scoreboard players={players} scores={scores} userId={userId} />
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
