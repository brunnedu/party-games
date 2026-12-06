import type { Player, Room } from '../room/api'
import { t } from '../strings.de'
import { Avatar } from './Avatar'

export function PlayerList({
  room,
  players,
  userId,
  online,
  onKick,
  onRename,
}: {
  room: Room
  players: Player[]
  userId: string
  online: ReadonlySet<string> | null
  onKick?: (player: Player) => void
  /** Shown beside one's own name. */
  onRename?: () => void
}) {
  return (
    <ul className="player-list">
      {players.map((p) => {
        const isOnline = !online || p.user_id === userId || online.has(p.user_id)
        return (
          <li key={p.user_id}>
            <Avatar player={p} offline={!isOnline} />
            <span className="player-name">{p.name}</span>
            {p.user_id === userId && <span className="tag">{t.you}</span>}
            {p.user_id === room.host_id && <span className="tag">{t.host}</span>}
            {!isOnline && <span className="muted">{t.offline}</span>}
            {onRename && p.user_id === userId && (
              <button className="link-button" onClick={onRename}>
                {t.rename}
              </button>
            )}
            {onKick && p.user_id !== userId && (
              <button className="link-button" onClick={() => onKick(p)}>
                {t.kick}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
