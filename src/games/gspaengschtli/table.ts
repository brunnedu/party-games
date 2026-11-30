// What a player sees and may tap, derived from the snapshot. The database checks
// all of it again.
import type { Piece, Snapshot } from './api'

/** In the own view, everyone's far corners are top left and top right. */
export const EXIT_COLUMNS = [0, 5] as const

export function seats(game: Snapshot['game'], userId: string) {
  const me = game.player_ids[0] === userId ? 0 : 1
  const other = me === 0 ? 1 : 0
  return { me, other, partnerId: game.player_ids[other] } as const
}

/**
 * Turns a board square into a square of the own view and back. Everyone sees
 * their own side at the bottom, so the second player's board is turned around.
 */
export function turned(square: number, me: 0 | 1) {
  return me === 0 ? square : 35 - square
}

/** Where a ghost may go: one square, not diagonally, not onto an own one. */
export function targets(pieces: readonly Piece[], piece: Piece): number[] {
  const row = Math.floor(piece.square / 6)
  const column = piece.square % 6
  return [
    [row - 1, column],
    [row + 1, column],
    [row, column - 1],
    [row, column + 1],
  ]
    .filter(([r, c]) => r! >= 0 && r! < 6 && c! >= 0 && c! < 6)
    .map(([r, c]) => r! * 6 + c!)
    .filter((square) => pieces.find((p) => p.square === square)?.owner !== piece.owner)
}

/** The own good ghost that can leave through the exit above this column now. */
export function escaper(
  snapshot: Snapshot,
  userId: string,
  column: (typeof EXIT_COLUMNS)[number],
): Piece | undefined {
  const { game, pieces, kinds } = snapshot
  if (game.phase !== 'play' || game.turn !== userId) return undefined
  const square = turned(column, seats(game, userId).me)
  return pieces.find(
    (p) => p.square === square && p.owner === userId && kinds[p.piece_id] === 'good',
  )
}

/** The own start squares, as board squares. */
export function homeSquares(pieces: readonly Piece[], userId: string) {
  return pieces.filter((p) => p.owner === userId).map((p) => p.square)
}

/** 4 of them, picked at random. */
export function randomGood(home: readonly number[]) {
  const rest = [...home]
  return Array.from({ length: 4 }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]!)
}
