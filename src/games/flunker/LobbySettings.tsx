import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { flunkerApi, ROUND_COUNTS } from './api'
import { s } from './strings.de'
import './flunker.css'

/** How many rounds. The host chooses, everyone sees. */
export function FlunkerLobbySettings({ room, userId, refresh }: GameViewProps) {
  const query = useQuery(() => flunkerApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const setup = query.data
  if (!setup) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  return (
    <section className="card stack">
      <h2 id="rounds-label">{s.roundsTitle}</h2>
      <div className="tabs flunker-counts" role="group" aria-labelledby="rounds-label">
        {ROUND_COUNTS.map((count) => (
          <button
            key={count}
            type="button"
            aria-pressed={setup.rounds === count}
            disabled={busy || room.host_id !== userId}
            onClick={() => void run(() => flunkerApi.setRounds(room.id, count))}
          >
            {count}
          </button>
        ))}
      </div>
      <p className="muted">{s.roundsHelp}</p>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
