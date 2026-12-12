import { rpc } from '../../core/rpc'
import { buildDeck, type TopicSet } from './topics'

export type Phase = 'ranking' | 'reveal' | 'game_over'

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  player_ids: [string, string]
  /** How many things are ranked: 3 or 5. */
  size: number
  /** 1 to 10. */
  round: number
  /** Whose taste it is this round. */
  subject_id: string
  /** In the order of player_ids: has sorted, or has tapped "Weiter". */
  ready: [boolean, boolean]
  swapped_by: string | null
  left_early: boolean
}

export interface Round {
  round_no: number
  topic_id: string
  subject_id: string
  /** The things (0 to 4) from first to last place: the subject's own order. */
  ranking: number[]
  guess: number[]
  points: number
}

/** What the database lets *this* player see. */
export interface Snapshot {
  game: Game
  topic_id: string
  can_swap: boolean
  /** This round's own ranking, once sent. The other one's is never here. */
  own_ranking: number[] | null
  /** The revealed rounds. */
  rounds: Round[]
}

export interface LobbySetup {
  sets: TopicSet[]
  size: number
  /** Ids of topics this room has seen. */
  played: string[]
}

const lobby = (roomId: string) =>
  rpc<LobbySetup | null>('gschmackssach_lobby', { p_room_id: roomId })

export const gschmackssachApi = {
  lobby,
  setSets: (roomId: string, sets: TopicSet[]) =>
    rpc('gschmackssach_set_sets', { p_room_id: roomId, p_sets: sets }),
  setSize: (roomId: string, size: number) =>
    rpc('gschmackssach_set_size', { p_room_id: roomId, p_size: size }),
  start: async (roomId: string) => {
    const setup = await lobby(roomId)
    await rpc('gschmackssach_start', {
      p_room_id: roomId,
      p_deck: buildDeck(setup?.sets ?? ['k'], setup?.played ?? []),
    })
  },
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('gschmackssach_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`gschmackssach_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    swap: () => call('swap'),
    rank: (ranking: number[]) => call('rank', { p_ranking: ranking }),
    next: () => call('next'),
  }
}
