import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { doppelagentApi, TURN_OPTIONS } from './api'
import { s } from './strings.de'
import './doppelagent.css'

export function DoppelagentLobbySettings({ room, userId, refresh }: GameViewProps) {
  const query = useQuery(() => doppelagentApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const settings = query.data
  if (!settings) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }
  const isHost = room.host_id === userId

  return (
    <section className="card stack">
      <h2 id="turns-label">{s.turnsTitle}</h2>
      <div className="tabs doppel-turns" role="group" aria-labelledby="turns-label">
        {TURN_OPTIONS.map((turns) => (
          <button
            key={turns}
            type="button"
            aria-pressed={settings.turns === turns}
            disabled={!isHost || busy}
            onClick={() => void run(() => doppelagentApi.setTurns(room.id, turns))}
          >
            {turns}
          </button>
        ))}
      </div>
      <p className="muted">{isHost ? s.turnsHelp : s.turnsGuest}</p>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
