import type { Player } from '../../core/room/api'
import { ErrorMessage } from '../../core/ui/components'
import { useAction } from '../../core/ui/useAction'
import { quizbrettApi, type DeviceRole, type Role } from './api'
import { s } from './strings.de'

const ORDER: Role[] = ['screen', 'gm', 'a', 'b']

/** Every device picks what it does. The choice is kept on the server. */
export function RolePicker({
  roomId,
  mine,
  roles,
  players,
  names,
  onChanged,
}: {
  roomId: string
  mine: Role | null
  roles: DeviceRole[]
  players: Player[]
  names?: [string, string]
  onChanged: () => unknown
}) {
  const { busy, error, run } = useAction(onChanged)
  const count = (role: Role) => roles.filter((r) => r.role === role).length
  const who = (role: Role) =>
    roles
      .filter((r) => r.role === role)
      .map((r) => players.find((p) => p.user_id === r.user_id)?.name ?? s.someone)
      .join(', ')
  const label = (role: Role) =>
    role === 'a' && names ? names[0] : role === 'b' && names ? names[1] : s.roles[role]
  return (
    <div className="stack">
      <div className="qb-roles" role="group" aria-label={s.roleTitle}>
        {ORDER.map((role) => (
          <button
            key={role}
            type="button"
            className="qb-role"
            aria-pressed={mine === role}
            disabled={busy}
            onClick={() => void run(() => quizbrettApi.setRole(roomId, role))}
          >
            <strong>{label(role)}</strong>
            <span>{s.roleHelp[role]}</span>
            <span className="muted">
              {count(role) > 0 ? who(role) : s.roleNone}
              {mine === role ? ` · ${s.roleMine}` : ''}
            </span>
          </button>
        ))}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </div>
  )
}
