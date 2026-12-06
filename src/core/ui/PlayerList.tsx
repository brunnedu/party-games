import type { Player, Room } from '../room/api'
import { t } from '../strings.de'
import { Avatar } from './Avatar'

export function PlayerList({
  room,
  players,
  userId,
  online,
  onKick,
  onEdit,
  onUnlock,
}: {
  room: Room
  players: Player[]
  userId: string
  online: ReadonlySet<string> | null
  onKick?: (player: Player) => void
  /** Shown beside one's own name while it is free to change; the host's always is. */
  onEdit?: () => void
  /** For the host: shown beside others whose name is fixed. */
  onUnlock?: (player: Player) => void
}) {
  return (
    <ul className="player-list">
      {players.map((p) => {
        const isOnline = !online || p.user_id === userId || online.has(p.user_id)
        const own = p.user_id === userId
        return (
          <li key={p.user_id}>
            <Avatar player={p} offline={!isOnline} />
            <span className="player-name">{p.name}</span>
            {own && <span className="tag">{t.you}</span>}
            {p.user_id === room.host_id && <span className="tag">{t.host}</span>}
            {!isOnline && <span className="muted">{t.offline}</span>}
            <span className="player-actions">
              {own && onEdit && (!p.locked || userId === room.host_id) && (
                <button className="link-button" onClick={onEdit}>
                  {t.editProfile}
                </button>
              )}
              {!own && onUnlock && p.locked && (
                <button className="link-button" onClick={() => onUnlock(p)}>
                  {t.unlockPlayer}
                </button>
              )}
              {onKick && !own && (
                <button className="link-button" onClick={() => onKick(p)}>
                  {t.kick}
                </button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
