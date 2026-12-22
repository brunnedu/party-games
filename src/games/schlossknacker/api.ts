import { rpc } from '../../core/rpc'

/** Colours are 0–5; a code has four of them. */
export const CODE_LENGTH = 4
export const COLOR_COUNT = 6
export const MAX_GUESSES = 10

export const MAKERS = ['player', 'circle', 'app'] as const
export type Maker = (typeof MAKERS)[number]

export interface Hint {
  /** Right colour in the right place. */
  exact: number
  /** Right colour in the wrong place. */
  near: number
}

export interface Guess extends Hint {
  code: number[]
}

export interface Lock {
  player_id: string
  setter_id: string | null
  /** Whether the code has been made. */
  ready: boolean
  count: number
  best: Hint | null
  solved: boolean
  points: number
  /** Null while it is secret from you. */
  code: number[] | null
  /** Null while you may only see the count and the best hint. */
  guesses: Guess[] | null
}

export interface Snapshot {
  game: {
    phase: 'setting' | 'guessing' | 'result'
    step: number
    round_no: number
    maker: Maker
    maker_id: string | null
  }
  /** In seat order; the ranking once the round is over. */
  locks: Lock[]
  scores: Record<string, number>
}

export const schlossknackerApi = {
  start: (roomId: string) => rpc('schlossknacker_start', { p_room_id: roomId }),
  lobby: (roomId: string) =>
    rpc<{ maker: Maker } | null>('schlossknacker_lobby', { p_room_id: roomId }),
  setMaker: (roomId: string, maker: Maker) =>
    rpc('schlossknacker_set_settings', { p_room_id: roomId, p_maker: maker }),
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('schlossknacker_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`schlossknacker_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    setCode: (code: number[]) => call('set_code', { p_code: code }),
    fill: () => call('fill'),
    guess: (number: number, code: number[]) => call('guess', { p_number: number, p_code: code }),
    endRound: () => call('end_round'),
    nextRound: () => call('next_round'),
  }
}

export type StepActions = ReturnType<typeof stepActions>
