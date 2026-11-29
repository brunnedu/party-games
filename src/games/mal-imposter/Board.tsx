import { useState, type CSSProperties } from 'react'
import { useHold } from '../../core/ui/useHold'
import { Canvas } from './Canvas'
import type { Game, Line } from './api'
import { penColor } from './colors'
import { s } from './strings.de'

function Chip({
  name,
  color,
  current,
  gone,
  onHold,
}: {
  name: string
  color: string
  current: boolean
  gone: boolean
  onHold: (held: boolean) => void
}) {
  const { holdProps } = useHold()
  // useHold tracks the press; the board only needs to hear about it.
  const report = <E,>(held: boolean, handler: (e: E) => void) => (e: E) => {
    handler(e)
    onHold(held)
  }
  const classes = ['pen-chip', 'hold-button', current && 'current', gone && 'gone']
  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(' ')}
      style={{ '--pen': color } as CSSProperties}
      aria-label={s.showLines(name)}
      aria-current={current || undefined}
      {...holdProps}
      onPointerDown={report(true, holdProps.onPointerDown)}
      onPointerUp={report(false, holdProps.onPointerUp)}
      onPointerLeave={report(false, holdProps.onPointerLeave)}
      onPointerCancel={report(false, holdProps.onPointerCancel)}
      onBlur={report(false, holdProps.onBlur)}
      onKeyDown={(e) => {
        holdProps.onKeyDown(e)
        if (e.key === ' ' || e.key === 'Enter') onHold(true)
      }}
      onKeyUp={(e) => {
        holdProps.onKeyUp(e)
        onHold(false)
      }}
    >
      <span className="pen-dot" aria-hidden />
      <span className="player-name">{name}</span>
    </button>
  )
}

/**
 * The shared drawing with a name for every colour. Holding a name shows only
 * that player's lines.
 */
export function Board({
  game,
  lines,
  nameOf,
  currentId,
  pending,
  onLine,
  penId,
  children,
}: {
  game: Game
  lines: Line[]
  nameOf: (id: string) => string
  /** Whose turn it is, marked among the names. */
  currentId?: string
  /** Your own line, not yet sent. */
  pending?: number[]
  /** Set while you may draw. */
  onLine?: (points: number[]) => void
  /** The player holding this phone, for the colour of a new line. */
  penId: string
  /** Goes between the drawing and the names. */
  children?: React.ReactNode
}) {
  const [shownId, setShownId] = useState<string>()
  const color = (id: string) => penColor(game.color_ids, id)
  const painted = lines.map((line) => ({
    color: color(line.player_id),
    points: line.points,
    faded: shownId !== undefined && shownId !== line.player_id,
  }))
  if (pending) {
    painted.push({ color: color(penId), points: pending, faded: false })
  }

  return (
    <>
      <Canvas
        lines={painted}
        penColor={color(penId)}
        onLine={onLine}
        label={s.drawingLabel(lines.length)}
      />
      {children}
      <section className="pen-legend">
        <ul>
          {game.color_ids.map((id) => (
            <li key={id}>
              <Chip
                name={nameOf(id)}
                color={color(id)}
                current={id === currentId}
                gone={!game.player_ids.includes(id)}
                onHold={(held) => setShownId(held ? id : undefined)}
              />
            </li>
          ))}
        </ul>
        <p className="muted center">{s.legendHelp}</p>
      </section>
    </>
  )
}
