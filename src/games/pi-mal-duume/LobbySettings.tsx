import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { pimalApi, QUESTION_COUNTS } from './api'
import { s } from './strings.de'
import './pi-mal-duume.css'

/** How many questions. The host chooses, everyone sees. */
export function PimalLobbySettings({ room, userId, refresh }: GameViewProps) {
  const query = useQuery(() => pimalApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const setup = query.data
  if (!setup) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }

  return (
    <section className="card stack">
      <h2 id="questions-label">{s.questionsTitle}</h2>
      <div className="tabs pimal-counts" role="group" aria-labelledby="questions-label">
        {QUESTION_COUNTS.map((count) => (
          <button
            key={count}
            type="button"
            aria-pressed={setup.questions === count}
            disabled={busy || room.host_id !== userId}
            onClick={() => void run(() => pimalApi.setQuestions(room.id, count))}
          >
            {count}
          </button>
        ))}
      </div>
      <p className="muted">{s.questionsHelp}</p>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
