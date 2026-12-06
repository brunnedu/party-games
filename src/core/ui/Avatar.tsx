import type { CSSProperties } from 'react'
import { BACKGROUNDS, parseAvatar, seatAvatar } from '../avatar/avatar'
import { drawAnimal } from '../avatar/draw'
import type { Player } from '../room/api'

// For someone who has left the room.
const NOBODY =
  '<circle cx="50" cy="42" r="18" fill="#8a7655"/><path d="M18 96Q20 64 50 64T82 96Z" fill="#8a7655"/>'

export function avatarFor(player: Player | undefined): { svg: string; color?: string } {
  if (!player) return { svg: NOBODY }
  const parts = parseAvatar(player.avatar) ?? seatAvatar(player.seat_order)
  return { svg: drawAnimal(parts), color: BACKGROUNDS[parts.bg] }
}

/** The animal alone; the markup only ever comes from the app's own drawings. */
export function AvatarDrawing({ svg }: { svg: string }) {
  return <svg viewBox="-4 -8 108 108" dangerouslySetInnerHTML={{ __html: svg }} />
}

export function Avatar({
  player,
  small,
  offline,
  checked,
}: {
  /** Undefined for someone who has left the room. */
  player: Player | undefined
  small?: boolean
  offline?: boolean
  checked?: boolean
}) {
  const { svg, color } = avatarFor(player)
  const classes = ['avatar', small && 'small', offline && 'offline'].filter(Boolean).join(' ')
  return (
    <span className={classes} style={{ '--avatar-color': color } as CSSProperties} aria-hidden>
      <AvatarDrawing svg={svg} />
      {checked && <span className="avatar-badge">✓</span>}
    </span>
  )
}
