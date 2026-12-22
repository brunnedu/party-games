import { rpc } from '../../core/rpc'

export type Phase = 'writing' | 'voting' | 'reveal' | 'game_over'

export type RoundCount = 5 | 8 | 12
export const ROUND_COUNTS: readonly RoundCount[] = [5, 8, 12]

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  rounds_total: number
  round_no: number
  /** A sentence with a blank (____). */
  question: string | null
  /** The last two rounds count double. */
  double: boolean
  /** Who has written a fake, or voted. */
  done_ids: string[]
  /** How many cards are showing in the reveal. */
  revealed: number
  card_count: number
}

export interface Person {
  id: string
  name: string
}

/** Until it is revealed, a card is nothing but its text. */
export interface Card {
  text: string
  /** This player wrote it. */
  mine: boolean
  shown?: boolean
  /** The place in the reveal, from 1. */
  pos?: number
  kind?: 'real' | 'fake' | 'house'
  authors?: Person[]
  voters?: Person[]
}

export interface Gain {
  delta: number
  correct: number
  fooled: number
  fell: number
}

export interface Result {
  gains: Record<string, Gain>
  fact: string
  source: string
}

export interface Stats {
  /** Right votes. */
  correct: number
  /** Votes won with a fake. */
  fooled: number
  /** Votes for a fake. */
  fell: number
}

export interface PastRound {
  round_no: number
  question: string
  answer: string
  fact: string
  source: string
}

export interface Snapshot {
  game: Game
  /** How long this phase has been running, by the database's clock. */
  phase_seconds: number
  own_fake: string | null
  /** A card number, from 0. */
  own_vote: number | null
  cards: Card[]
  result: Result | null
  scores: Record<string, number>
  stats: Record<string, Stats>
  history: PastRound[]
}

export const flunkerApi = {
  start: (roomId: string) => rpc('flunker_start', { p_room_id: roomId }),
  snapshot: (roomId: string) => rpc<Snapshot | null>('flunker_snapshot', { p_room_id: roomId }),
  lobby: (roomId: string) => rpc<{ rounds: RoundCount } | null>('flunker_lobby', { p_room_id: roomId }),
  setRounds: (roomId: string, rounds: RoundCount) =>
    rpc('flunker_set_settings', { p_room_id: roomId, p_rounds: rounds }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`flunker_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    write: (text: string) => call('write', { p_text: text }),
    vote: (card: number) => call('vote', { p_card: card }),
    next: () => call('next'),
    /** How many cards the caller sees, against a double tap. */
    reveal: (revealed: number) => call('reveal', { p_revealed: revealed }),
    replace: () => call('replace'),
  }
}

export type StepActions = ReturnType<typeof stepActions>
