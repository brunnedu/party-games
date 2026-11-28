import { rpc } from '../../core/rpc'
import type { DeckChoice, Question } from './questions'

export type Phase = 'choosing' | 'round' | 'done' | 'game_over'

export interface Reveal {
  player_id: string
  number: number
  /** Lower than the number revealed just before. */
  mistake: boolean
}

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  /** Completed rounds. */
  rounds_played: number
  captain_id: string | null
  /** Players of this round in answer order, the captain first. */
  player_ids: string[]
  /** Null for the captain's own question, which may also have no text. */
  question_id: string | null
  question: string | null
  scale_from: string | null
  scale_to: string | null
  /** Typed answers; spoken ones aren't recorded. */
  answers: Record<string, string>
  /** In the order the captain revealed them. */
  reveals: Reveal[]
  /** Totals of the completed rounds. */
  unicorns: number
  poops: number
  captain_ids: string[]
}

export interface HistoryRound {
  round_no: number
  captain_id: string
  question: string | null
  scale_from: string | null
  scale_to: string | null
  reveals: (Reveal & { answer: string | null })[]
}

export interface Snapshot {
  game: Game
  own_number: number | null
  decks: DeckChoice
  /** Ids of questions this room has played. */
  played: string[]
  history: HistoryRound[]
}

export interface LobbySetup {
  order_ids: string[]
  decks: DeckChoice
  played: string[]
}

export const zaehApi = {
  start: (roomId: string) => rpc('zaeh_start', { p_room_id: roomId }),
  snapshot: (roomId: string) => rpc<Snapshot | null>('zaeh_snapshot', { p_room_id: roomId }),
  lobby: (roomId: string) => rpc<LobbySetup | null>('zaeh_lobby', { p_room_id: roomId }),
  setOrder: (roomId: string, order: string[]) =>
    rpc('zaeh_set_settings', { p_room_id: roomId, p_order: order }),
  setDecks: (roomId: string, decks: DeckChoice) =>
    rpc('zaeh_set_settings', { p_room_id: roomId, p_decks: decks }),
  finish: (roomId: string) => rpc('zaeh_finish', { p_room_id: roomId }),
}

/** What the captain asks: a question from a deck, or their own. */
export type Asking = Question | { own: string }

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`zaeh_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    claim: (asking: Asking) =>
      call(
        'claim',
        'own' in asking
          ? { p_question: asking.own }
          : {
              p_question_id: asking.id,
              p_question: asking.text,
              p_from: asking.from,
              p_to: asking.to,
            },
      ),
    answer: (text: string) => call('answer', { p_answer: text }),
    reveal: (playerId: string, position: number) =>
      call('reveal', { p_player_id: playerId, p_position: position }),
    cancel: () => call('cancel'),
  }
}

export type StepActions = ReturnType<typeof stepActions>
