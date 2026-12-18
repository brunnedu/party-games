import { useState } from 'react'
import { s } from './strings.de'
import type { ViewProps } from './view'

/** Everyone but the one who is up sees a dark, quiet screen: eyes are closed. */
export function Night(props: ViewProps) {
  const { snapshot, userId } = props
  const { game, me } = snapshot
  const turn =
    me?.alive &&
    ((game.phase === 'night_wolves' && me.role === 'werewolf') ||
      (game.phase === 'night_seer' && me.role === 'seer') ||
      (game.phase === 'night_witch' && me.role === 'witch'))

  return (
    <div className="ww-night" key={`${game.phase}:${turn ? userId : ''}`}>
      {!turn ? (
        <NightIdle dead={!!me && !me.alive} />
      ) : game.phase === 'night_wolves' ? (
        <Wolves {...props} />
      ) : game.phase === 'night_seer' ? (
        <Seer {...props} />
      ) : (
        <Witch {...props} />
      )}
    </div>
  )
}

/** What the dark screen says: eyes closed, or waiting for the next sound. */
export function NightIdle({ dead }: { dead: boolean }) {
  return (
    <>
      <span className="ww-moon" aria-hidden>
        🌙
      </span>
      <p>{dead ? s.nightDead : s.nightIdle}</p>
    </>
  )
}

function Wolves({ snapshot, actions, act, busy, nameOf, userId }: ViewProps) {
  const wolves = snapshot.players.filter((p) => p.alive && p.role === 'werewolf')
  const targets = snapshot.players.filter((p) => p.alive && p.role !== 'werewolf')
  const votes = snapshot.wolf_votes
  const voted = wolves.filter((w) => votes[w.user_id])
  const disagree = voted.length === wolves.length && new Set(Object.values(votes)).size > 1

  return (
    <>
      <h2>{s.wolvesTitle}</h2>
      <p>{s.wolvesHelp}</p>
      <ul className="ww-pick">
        {targets.map((p) => {
          const by = wolves.filter((w) => votes[w.user_id] === p.user_id)
          return (
            <li key={p.user_id}>
              <button
                type="button"
                aria-pressed={votes[userId] === p.user_id}
                disabled={busy}
                onClick={() => act(() => actions.wolfVote(p.user_id))}
              >
                <strong>{nameOf(p.user_id)}</strong>
                {by.length > 0 && <span>{by.map((w) => nameOf(w.user_id)).join(', ')}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <p>{disagree ? s.wolvesDisagree : votes[userId] ? s.wolvesWaiting : ''}</p>
    </>
  )
}

function Seer({ snapshot, actions, act, busy, nameOf, userId }: ViewProps) {
  const result = snapshot.seer
  if (result) {
    return (
      <>
        <h2>{s.seerTitle}</h2>
        <p className="ww-answer">
          {(result.is_wolf ? s.seerIs : s.seerIsNot)(nameOf(result.target))}
        </p>
        <button type="button" disabled={busy} onClick={() => act(actions.seerDone)}>
          {s.closeEyes}
        </button>
      </>
    )
  }
  return (
    <>
      <h2>{s.seerTitle}</h2>
      <ul className="ww-pick">
        {snapshot.players
          .filter((p) => p.alive && p.user_id !== userId)
          .map((p) => (
            <li key={p.user_id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => actions.seer(p.user_id))}
              >
                <strong>{nameOf(p.user_id)}</strong>
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}

function Witch({ snapshot, actions, act, busy, nameOf, userId }: ViewProps) {
  const potions = snapshot.witch
  const [heal, setHeal] = useState(false)
  const [poison, setPoison] = useState<string | null>(null)
  if (!potions) return null

  return (
    <>
      <h2>{s.witchTitle}</h2>
      <p>{potions.victim ? s.witchVictim(nameOf(potions.victim)) : s.witchNoVictim}</p>
      {potions.victim ? (
        <button
          type="button"
          className="ww-toggle"
          aria-pressed={heal}
          onClick={() => setHeal(!heal)}
        >
          {s.witchHeal(nameOf(potions.victim))}
        </button>
      ) : (
        !potions.heal_left && <p className="ww-dim">{s.witchHealUsed}</p>
      )}
      {potions.poison_left ? (
        <>
          <p>{s.witchPoison}</p>
          <ul className="ww-pick">
            <li>
              <button type="button" aria-pressed={poison === null} onClick={() => setPoison(null)}>
                <strong>{s.witchPoisonNobody}</strong>
              </button>
            </li>
            {snapshot.players
              .filter((p) => p.alive && p.user_id !== userId)
              .map((p) => (
                <li key={p.user_id}>
                  <button
                    type="button"
                    aria-pressed={poison === p.user_id}
                    onClick={() => setPoison(p.user_id)}
                  >
                    <strong>{nameOf(p.user_id)}</strong>
                  </button>
                </li>
              ))}
          </ul>
        </>
      ) : (
        <p className="ww-dim">{s.witchPoisonUsed}</p>
      )}
      <button type="button" disabled={busy} onClick={() => act(() => actions.witch(heal, poison))}>
        {s.closeEyes}
      </button>
    </>
  )
}
