import { rpc } from '../../core/rpc'
import { buildDecks } from './questions'

export type Phase = 'pick' | 'talk' | 'pause' | 'gaze' | 'game_over'

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  player_ids: [string, string]
  /** 1 to 3. */
  level: number
  /** 1 to 5 within the depth. */
  turn: number
  /** Who picks the question this turn. */
  asker: string
  /** The picked question's id, while talking. */
  question: string | null
  left_early: boolean
}

export interface Snapshot {
  game: Game
  /** The ids of the two questions on offer. */
  options: [string, string]
}

export const tueefgangApi = {
  start: async (roomId: string) => {
    const setup = await rpc<{ played: string[] } | null>('tueefgang_lobby', {
      p_room_id: roomId,
    })
    const [light, mid, deep] = buildDecks(setup?.played ?? [])
    await rpc('tueefgang_start', {
      p_room_id: roomId,
      p_light: light,
      p_mid: mid,
      p_deep: deep,
    })
  },
  snapshot: (roomId: string) =>
    rpc<Snapshot | null>('tueefgang_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`tueefgang_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    pick: (question: string) => call('pick', { p_question: question }),
    swap: () => call('swap'),
    next: () => call('next'),
  }
}
