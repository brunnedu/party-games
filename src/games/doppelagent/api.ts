import { rpc } from '../../core/rpc'

export type Phase = 'clue' | 'guess' | 'sudden_death' | 'game_over'
/** Green, assassin or bystander. */
export type Mark = 'g' | 'a' | 'n'
export const TURN_OPTIONS = [9, 10, 11] as const

export interface Outcome {
  won: boolean
  reason: 'all_found' | 'assassin' | 'sudden_death' | 'left'
}

export interface Game {
  phase: Phase
  /** Counts every action that changes the board. */
  step: number
  player_ids: [string, string]
  words: string[]
  turns: number
  /** Including the one being played. */
  turns_left: number
  /** Whose clue it is; null before the first one and in sudden death. */
  giver: string | null
  /** One per player: all green words on this player's key are found. */
  done: [boolean, boolean]
  outcome: Outcome | null
}

export interface Clue {
  turn_no: number
  giver: string
  /** null: said aloud. */
  word: string | null
  number: number | null
}

export interface Guess {
  seq: number
  /** null in sudden death. */
  turn_no: number | null
  user_id: string
  /** 1 to 25. */
  position: number
  /** By the other player's key. */
  result: Mark
}

/** What the database lets *this* player see. */
export interface Snapshot {
  game: Game
  /** By player: only the own one until the game is over. */
  keys: Record<string, Mark[]>
  clues: Clue[]
  guesses: Guess[]
}

export const doppelagentApi = {
  start: (roomId: string) => rpc('doppelagent_start', { p_room_id: roomId }),
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('doppelagent_snapshot', { p_room_id: roomId }),
  lobby: (roomId: string) =>
    rpc<{ turns: number }>('doppelagent_lobby', { p_room_id: roomId }),
  setTurns: (roomId: string, turns: number) =>
    rpc('doppelagent_set_turns', { p_room_id: roomId, p_turns: turns }),
}

/** In-game actions, bound to one room and board state. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`doppelagent_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    typedClue: (word: string, number: number) =>
      call('clue', { p_word: word, p_number: number }),
    spokenClue: () => call('clue'),
    guess: (position: number) => call('guess', { p_position: position }),
    stop: () => call('stop'),
  }
}
