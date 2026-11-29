import { rpc } from '../../core/rpc'

export type Phase = 'guessing' | 'betting' | 'result' | 'game_over'

export type QuestionCount = 5 | 7 | 10
export const QUESTION_COUNTS: readonly QuestionCount[] = [5, 7, 10]

/** One place on the betting board. */
export interface Slot {
  value: number
  /** Pays this to 1. */
  odds: number
  /** With their names, because they may leave. */
  authors: { id: string; name: string }[]
}

/** What "all guesses too high" pays. Bets call that slot 0. */
export const TOO_HIGH_ODDS = 6

export interface Gain {
  /** For writing the winning guess. */
  bonus: number
  /** Won minus lost. */
  bets: number
}

export interface Result {
  answer: number
  note: string | null
  source: string
  /** Slots count from 1; 0 means all guesses were too high. */
  winner: number
  gains: Record<string, Gain>
}

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  questions_total: number
  /** Resolved questions that count. */
  questions_done: number
  question: string
  unit: string
  /** Who has guessed, or finished betting. */
  done_ids: string[]
  /** In rising order, from betting on. */
  slots: Slot[]
  result: Result | null
}

export interface Bet {
  player_id: string
  chip: 1 | 2
  slot: number
  /** Points riding on the chip, on top of its own 1. */
  extra: number
}

export interface PastQuestion {
  question_no: number
  question: string
  unit: string
  answer: number
  note: string | null
  source: string
}

export interface Snapshot {
  game: Game
  /** How long this phase has been running, by the database's clock. */
  phase_seconds: number
  own_guess: number | null
  bets: Bet[]
  scores: Record<string, number>
  history: PastQuestion[]
}

/** Where one chip lies; a null slot means it isn't placed. */
export interface Chip {
  slot: number | null
  extra: number
}

export const pimalApi = {
  start: (roomId: string) => rpc('pimal_start', { p_room_id: roomId }),
  snapshot: (roomId: string) => rpc<Snapshot | null>('pimal_snapshot', { p_room_id: roomId }),
  lobby: (roomId: string) =>
    rpc<{ questions: QuestionCount } | null>('pimal_lobby', { p_room_id: roomId }),
  setQuestions: (roomId: string, questions: QuestionCount) =>
    rpc('pimal_set_settings', { p_room_id: roomId, p_questions: questions }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`pimal_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    guess: (value: number) => call('guess', { p_value: value }),
    bet: ([first, second]: readonly [Chip, Chip]) =>
      call('bet', {
        p_slot_1: first.slot,
        p_extra_1: first.extra,
        p_slot_2: second.slot,
        p_extra_2: second.extra,
      }),
    lock: () => call('lock'),
    force: () => call('force'),
    replace: () => call('replace'),
    next: () => call('next'),
  }
}

export type StepActions = ReturnType<typeof stepActions>
