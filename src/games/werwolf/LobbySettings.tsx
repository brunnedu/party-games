import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { werwolfApi } from './api'
import { roleSetup, SPECIAL_ROLES, type Role } from './roles'
import { s } from './strings.de'
import './werwolf.css'

const ORDER: Role[] = ['werewolf', 'seer', 'witch', 'hunter', 'villager']

/** Which special roles play: the host chooses, everyone sees. */
export function WerwolfLobbySettings({ room, players, userId, refresh }: GameViewProps) {
  const query = useQuery(() => werwolfApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const settings = query.data
  if (!settings) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }
  const isHost = room.host_id === userId
  const setup = roleSetup(players.length, settings)

  return (
    <section className="card stack">
      <h2 id="roles-label">{s.setupTitle}</h2>
      <div className="ww-roles" role="group" aria-labelledby="roles-label">
        {SPECIAL_ROLES.map((role) => (
          <button
            key={role}
            type="button"
            aria-pressed={settings[role]}
            disabled={!isHost || busy}
            onClick={() =>
              void run(() =>
                werwolfApi.setSettings(room.id, { ...settings, [role]: !settings[role] }),
              )
            }
          >
            <span className="ww-check" aria-hidden>
              {settings[role] ? '✓' : ''}
            </span>
            <span>
              <strong>{s.roles[role]}</strong>
              <span>{s.setupHelp[role]}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="muted">{isHost ? s.setupHost : s.setupGuest}</p>
      {players.length >= 5 ? (
        <p>
          <strong>{s.setupFor(players.length)}: </strong>
          {ORDER.filter((role) => setup[role] > 0)
            .map((role) => s.setupCount(setup[role], role))
            .join(', ')}
        </p>
      ) : (
        <p className="muted">{s.setupNeedPlayers}</p>
      )}
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
