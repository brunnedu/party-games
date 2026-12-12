// The topics ship with the app: they aren't secret. The database only learns
// their ids.
import { ANNOYING } from './topics.annoying.de'
import { DATE } from './topics.date.de'
import { KNOW } from './topics.know.de'
import { PERSONAL } from './topics.personal.de'

export type TopicRow = readonly [
  number: number,
  title: string,
  things: readonly [string, string, string, string, string],
]

/** "k": Kennenlernen, "p": Persönlich, "d": Romantik, "n": Was nervt?. Also the first letter of an id. */
export const SETS = ['k', 'p', 'd', 'n'] as const
export type TopicSet = (typeof SETS)[number]

export interface Topic {
  /** Such as "k12". */
  id: string
  title: string
  /** A ranking refers to these by their position, 0 to 4. */
  things: readonly string[]
}

const build = (set: TopicSet, rows: readonly TopicRow[]): Topic[] =>
  rows.map(([n, title, things]) => ({ id: `${set}${n}`, title, things }))

export const TOPICS: Record<TopicSet, readonly Topic[]> = {
  k: build('k', KNOW),
  p: build('p', PERSONAL),
  d: build('d', DATE),
  n: build('n', ANNOYING),
}

const BY_ID = new Map(SETS.flatMap((set) => TOPICS[set]).map((topic) => [topic.id, topic]))

/** Undefined if this phone still runs an older version of the app. */
export const findTopic = (id: string): Topic | undefined => BY_ID.get(id)

/**
 * The things of a topic that are ranked, as positions 0 to 4: all of them, or
 * the first 3, which are written to differ the most.
 */
export const shownThings = (size: number): number[] => [0, 1, 2, 3, 4].slice(0, size)

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/**
 * The topic ids of a game: all of the chosen sets, shuffled, those the room has
 * not seen yet first. `random` returns a number from 0 up to, not including, 1.
 */
export function buildDeck(
  sets: readonly TopicSet[],
  played: readonly string[],
  random: () => number = Math.random,
): string[] {
  const seen = new Set(played)
  const ids = sets.flatMap((set) => TOPICS[set].map((topic) => topic.id))
  return [
    ...shuffled(ids.filter((id) => !seen.has(id)), random),
    ...shuffled(ids.filter((id) => seen.has(id)), random),
  ]
}
