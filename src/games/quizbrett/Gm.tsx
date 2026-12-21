import { roomApi } from '../../core/room/api'
import { Controls, QuestionPanel } from './Controls'
import { quizbrettApi } from './api'
import { Final, Scoreboard, type ViewProps } from './parts'
import { s } from './strings.de'

/** The gamemaster: solutions, notes, both answers, and every control. */
export function Gm(props: ViewProps) {
  const { game, act, roomId, isHost, busy } = props
  return (
    <div className="qb-gm stack">
      <Scoreboard game={game} />
      {game.phase === 'over' ? (
        <section className="card">
          <Final game={game}>
            {isHost && (
              <div className="qb-buttons">
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => act(() => quizbrettApi.start(roomId))}
                >
                  {s.playAgain}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => act(() => roomApi.returnToLobby(roomId))}
                >
                  {s.backToLobby}
                </button>
              </div>
            )}
          </Final>
        </section>
      ) : (
        <QuestionPanel {...props} />
      )}
      <section className="card stack">
        <h2>{s.controls}</h2>
        <Controls {...props} />
      </section>
    </div>
  )
}
