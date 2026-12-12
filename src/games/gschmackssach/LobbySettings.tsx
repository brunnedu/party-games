import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { gschmackssachApi } from './api'
import { s } from './strings.de'
import { SETS } from './topics'
import './gschmackssach.css'

/** The topic sets: the host chooses one or more, everyone sees. */
export function GschmackssachLobbySettings({ room, userId, refresh }: GameViewProps) {
  const query = useQuery(() => gschmackssachApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const setup = query.data
  if (!setup) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }
  const isHost = room.host_id === userId

  return (
    <section className="card stack">
      <h2 id="sets-label">{s.setsTitle}</h2>
      <div className="gs-sets" role="group" aria-labelledby="sets-label">
        {SETS.map((set) => {
          const on = setup.sets.includes(set)
          return (
            <button
              key={set}
              type="button"
              aria-pressed={on}
              // The last one can't be switched off.
              disabled={!isHost || busy || (on && setup.sets.length === 1)}
              onClick={() =>
                void run(() =>
                  gschmackssachApi.setSets(
                    room.id,
                    SETS.filter((other) => (other === set ? !on : setup.sets.includes(other))),
                  ),
                )
              }
            >
              <span className="gs-check" aria-hidden>
                {on ? '✓' : ''}
              </span>
              <span>
                <strong>{s.sets[set]}</strong>
                <span>{s.setsHelp[set]}</span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="muted">{isHost ? s.setsHost : s.setsGuest}</p>
      <h2 id="size-label">{s.sizeTitle}</h2>
      <div className="gs-sets gs-size" role="group" aria-labelledby="size-label">
        {([3, 5] as const).map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={setup.size === size}
            disabled={!isHost || busy}
            onClick={() => void run(() => gschmackssachApi.setSize(room.id, size))}
          >
            <span>
              <strong>{s.sizes[size]}</strong>
              <span>{s.sizesHelp[size]}</span>
            </span>
          </button>
        ))}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
