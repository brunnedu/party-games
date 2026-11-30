import { rpc } from '../../core/rpc'

export type Phase = 'setup' | 'play' | 'game_over'
export type Kind = 'good' | 'bad'

export interface Outcome {
  /** null: a draw, or someone left. */
  winner: string | null
  reason: 'good_captured' | 'bad_captured' | 'escaped' | 'draw' | 'left'
}

export interface LastMove {
  by: string
  from: number
  /** null: out through an exit. */
  to: number | null
  captured: Kind | null
}

export interface Game {
  phase: Phase
  /** Counts the moves. */
  step: number
  player_ids: [string, string]
  /** This and the two tallies are in the order of player_ids. */
  ready: [boolean, boolean]
  turn: string | null
  /** The ghosts each player has captured. */
  took_good: [number, number]
  took_bad: [number, number]
  last_move: LastMove | null
  draw_offer: string | null
  outcome: Outcome | null
}

export interface Piece {
  piece_id: number
  owner: string
  /** 0 to 35, row by row, as the first player sees the board. */
  square: number
}

/** What the database lets *this* player see. */
export interface Snapshot {
  game: Game
  pieces: Piece[]
  /** By piece_id: only the own ones until the game is over. */
  kinds: Record<string, Kind>
}

export const gspaengschtliApi = {
  start: (roomId: string) => rpc('gspaengschtli_start', { p_room_id: roomId }),
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('gspaengschtli_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and board state. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`gspaengschtli_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    ready: (good: number[]) => call('ready', { p_good: good }),
    unready: () => call('unready'),
    move: (from: number, to: number) => call('move', { p_from: from, p_to: to }),
    escape: (from: number) => call('escape', { p_from: from }),
    offerDraw: () => call('offer_draw'),
    acceptDraw: () => call('accept_draw'),
    clearDraw: () => call('clear_draw'),
  }
}
