import { rpc } from '../../core/rpc'

export type Phase = 'drawing' | 'voting' | 'guessing' | 'round_result' | 'game_over'
export type Outcome = 'escaped' | 'caught_guessed' | 'caught_missed' | 'cancelled'

export interface Game {
  phase: Phase
  round_no: number
  category: string
  /** Players of this round, in drawing order. */
  player_ids: string[]
  /** The order as the round started; a player's place in it is their colour. */
  color_ids: string[]
  /** Who draws each line, and which one is next (counting from 1). */
  turns: string[]
  turn_no: number
  voted_ids: string[]
  vote_no: number
  candidate_ids: string[]
  /** Judges the guess if the host is the imposter. */
  deputy_id: string | null
  /** The next three stay null until the round reveals them. */
  imposter_id: string | null
  word: string | null
  outcome: Outcome | null
  accused_id: string | null
}

export interface Line {
  player_id: string
  /** x and y in turn, 0 to 1000. */
  points: number[]
}

export interface Vote {
  vote_no: number
  voter_id: string
  target_id: string
}

/** What the database lets *this* player see. */
export interface Snapshot {
  game: Game
  /** Own role only; null for someone who joined after the round started. */
  role: { is_imposter: boolean; word: string | null } | null
  lines: Line[]
  votes: Vote[]
  scores: Record<string, number>
}

export const malImposterApi = {
  start: (roomId: string) => rpc('mal_imposter_start', { p_room_id: roomId }),
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('mal_imposter_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and round. */
export function roundActions(roomId: string, roundNo: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`mal_imposter_${fn}`, { p_room_id: roomId, p_round_no: roundNo, ...args })
  return {
    draw: (turnNo: number, points: number[]) =>
      call('draw', { p_turn_no: turnNo, p_points: points }),
    skipTurn: (turnNo: number) => call('skip_turn', { p_turn_no: turnNo }),
    vote: (voteNo: number, targetId: string) =>
      call('vote', { p_vote_no: voteNo, p_target_id: targetId }),
    closeVoting: () => call('close_voting'),
    revealWord: () => call('reveal_word'),
    judgeGuess: (correct: boolean) => call('judge_guess', { p_correct: correct }),
    skipGuess: () => call('skip_guess'),
    newDeputy: () => call('new_deputy'),
    cancelRound: () => call('cancel_round'),
    nextRound: () => call('next_round'),
    endGame: () => call('end_game'),
  }
}

export type RoundActions = ReturnType<typeof roundActions>
