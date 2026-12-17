// The questions ship with the app; the database only learns their ids.
import { DEEP, LIGHT, MID } from './questions.de'

const build = (letter: string, texts: readonly string[]) =>
  texts.map((text, i) => ({ id: `${letter}${i + 1}`, text }))

/** From light to deep: "Schnorcheln", "Tauchen", "Tiefsee". */
export const DEPTHS = [build('s', LIGHT), build('t', MID), build('f', DEEP)] as const

const BY_ID = new Map(DEPTHS.flat().map((q) => [q.id, q.text]))

/** Undefined if this phone still runs an older version of the app. */
export const questionText = (id: string) => BY_ID.get(id)

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/**
 * One deck of ids per depth, shuffled, those the room has not had yet first.
 * `random` returns a number from 0 up to, not including, 1.
 */
export function buildDecks(played: readonly string[], random: () => number = Math.random) {
  const seen = new Set(played)
  return DEPTHS.map((questions) => {
    const ids = questions.map((q) => q.id)
    return [
      ...shuffled(ids.filter((id) => !seen.has(id)), random),
      ...shuffled(ids.filter((id) => seen.has(id)), random),
    ]
  }) as [string[], string[], string[]]
}
