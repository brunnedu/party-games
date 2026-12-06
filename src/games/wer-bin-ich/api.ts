import { rpc } from '../../core/rpc'

export interface Game {
  phase: 'writing' | 'asking' | 'result'
  round_no: number
  started_at: string
}

export interface Entry {
  player_id: string
  author_id: string
  /** Null while it is your own and still secret. */
  character: string | null
  claimed: boolean
  outcome: 'solved' | 'gave_up' | null
}

export interface Snapshot {
  game: Game
  /** The solved ones first, in finishing order. */
  entries: Entry[]
  scores: Record<string, number>
}

export const werBinIchApi = {
  start: (roomId: string) => rpc('werbinich_start', { p_room_id: roomId }),
  snapshot: (roomId: string) => rpc<Snapshot | null>('werbinich_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and round. */
export function roundActions(roomId: string, roundNo: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`werbinich_${fn}`, { p_room_id: roomId, p_round_no: roundNo, ...args })
  return {
    set: (playerId: string, character: string, before: string | null) =>
      call('set', { p_player_id: playerId, p_character: character, p_before: before }),
    remove: (playerId: string) => call('remove', { p_player_id: playerId }),
    begin: () => call('begin'),
    claim: (claim: boolean) => call('claim', { p_claim: claim }),
    judge: (playerId: string, correct: boolean) =>
      call('judge', { p_player_id: playerId, p_correct: correct }),
    giveUp: () => call('give_up'),
    endRound: () => call('end_round'),
    nextRound: () => call('next_round'),
  }
}

export type RoundActions = ReturnType<typeof roundActions>
