import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { MAKERS, schlossknackerApi } from './api'
import { s } from './strings.de'
import './schlossknacker.css'

/** Who makes the codes. The host chooses, everyone sees. */
export function SchlossknackerLobbySettings({ room, userId, refresh }: GameViewProps) {
  const query = useQuery(() => schlossknackerApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const setup = query.data
  if (!setup) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }

  return (
    <section className="card stack">
      <h2 id="maker-label">{s.makerTitle}</h2>
      <div className="tabs lock-makers" role="group" aria-labelledby="maker-label">
        {MAKERS.map((maker) => (
          <button
            key={maker}
            type="button"
            aria-pressed={setup.maker === maker}
            disabled={busy || room.host_id !== userId}
            onClick={() => void run(() => schlossknackerApi.setMaker(room.id, maker))}
          >
            {s.makers[maker]}
          </button>
        ))}
      </div>
      <p className="muted">{s.makerHelp[setup.maker]}</p>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
