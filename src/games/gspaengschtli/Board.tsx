import type { Kind } from './api'
import { Ghost } from './Ghost'
import { s } from './strings.de'
import { EXIT_COLUMNS } from './table'

/** One square of the own view. */
export interface Cell {
  /** null: no ghost. "hidden": one whose kind this player doesn't know. */
  ghost: Kind | 'hidden' | null
  mine: boolean
  /** A start square during the setup. */
  start?: boolean
  selected?: boolean
  target?: boolean
  lastFrom?: boolean
  lastTo?: boolean
  /** The other's ghost, shown at the end. */
  revealed?: boolean
  onTap?: () => void
}

function describe(cell: Cell) {
  const kind = cell.ghost === 'hidden' ? null : cell.ghost
  if (cell.start) {
    return kind === 'good' ? s.goodSetup : kind === 'bad' ? s.badSetup : s.openSetup
  }
  if (!cell.ghost) return s.empty
  return cell.mine ? s.yourGhost(kind) : s.theirGhost(kind)
}

/**
 * The board as this player sees it, with the two exits above its far corners.
 * `exits` holds what tapping each does, if it is open.
 */
export function Board({
  cells,
  exits,
}: {
  cells: Cell[]
  exits: readonly ((() => void) | undefined)[]
}) {
  return (
    <div className="gsp-boardwrap">
      <div className="gsp-exits">
        {EXIT_COLUMNS.map((column, i) => (
          <button
            key={column}
            type="button"
            className={`gsp-exit${exits[i] ? ' open' : ''}`}
            aria-label={s.exit(i === 0 ? 'left' : 'right')}
            disabled={!exits[i]}
            onClick={exits[i]}
          >
            ⇧
          </button>
        ))}
      </div>
      <div className="gsp-board">
        {cells.map((cell, square) => {
          const row = Math.floor(square / 6)
          const column = square % 6
          const classes = [
            'gsp-cell',
            (row + column) % 2 && 'dark',
            row === 0 && (column === 0 || column === 5) && 'corner',
            cell.start && 'start',
            cell.lastFrom && 'last-from',
            cell.lastTo && 'last-to',
            cell.revealed && 'revealed',
            cell.selected && 'selected',
            cell.target && 'target',
            cell.target && cell.ghost && 'occupied',
          ]
          return (
            <button
              key={square}
              type="button"
              className={classes.filter(Boolean).join(' ')}
              aria-label={s.square(row + 1, column + 1, describe(cell))}
              aria-pressed={cell.selected || undefined}
              aria-disabled={!cell.onTap || undefined}
              onClick={cell.onTap}
            >
              {cell.ghost && <Ghost kind={cell.ghost === 'hidden' ? null : cell.ghost} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
