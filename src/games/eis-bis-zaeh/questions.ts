// The questions ship with the app: they aren't secret, and everyone may browse
// them. The database only learns which one is in play.
import { ADULT } from './questions.adult.de'
import { CLASSIC } from './questions.classic.de'

export type QuestionRow = readonly [number: number, text: string, from: string, to: string]

export type Deck = 'classic' | 'adult'

/** What the host can choose. */
export type DeckChoice = Deck | 'mixed'

export interface Question {
  /** "k12" (classic) or "a12" (18+). The database checks the first letter. */
  id: string
  deck: Deck
  text: string
  from: string
  to: string
}

const build = (deck: Deck, prefix: string, rows: readonly QuestionRow[]): Question[] =>
  rows.map(([n, text, from, to]) => ({ id: `${prefix}${n}`, deck, text, from, to }))

export const QUESTIONS: Record<Deck, readonly Question[]> = {
  classic: build('classic', 'k', CLASSIC),
  adult: build('adult', 'a', ADULT),
}

export function questionsFor(choice: DeckChoice): readonly Question[] {
  return choice === 'mixed' ? [...QUESTIONS.classic, ...QUESTIONS.adult] : QUESTIONS[choice]
}

/**
 * A random question, preferring ones not yet played and never `previous` twice in
 * a row. `random` returns a number from 0 up to, not including, 1.
 */
export function randomQuestion(
  pool: readonly Question[],
  played: ReadonlySet<string>,
  previous?: string,
  random: () => number = Math.random,
): Question | undefined {
  const fresh = pool.filter((q) => !played.has(q.id) && q.id !== previous)
  const rest = pool.filter((q) => q.id !== previous)
  const from = fresh.length > 0 ? fresh : rest.length > 0 ? rest : pool
  return from[Math.floor(random() * from.length)]
}
