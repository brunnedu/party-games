// The logic behind the screens, without React.
import type { Round } from './api'

/** The 3 or 5 places, each with the thing (0 to 4) tapped into it. */
export type Slots = readonly (number | null)[]

export const noSlots = (size: number): Slots => Array<number | null>(size).fill(null)

/**
 * A tap on a thing: it takes the first free place, or gives up the one it has.
 * The others keep their numbers.
 */
export function tapThing(slots: Slots, thing: number): Slots {
  const at = slots.indexOf(thing)
  const target = at >= 0 ? at : slots.indexOf(null)
  return slots.map((held, i) => (i === target ? (at >= 0 ? null : thing) : held))
}

/** The ranking to send, once all places are taken. */
export const completeRanking = (slots: Slots): number[] | undefined =>
  slots.every((thing) => thing !== null) ? ([...slots] as number[]) : undefined

export type Hit = 'exact' | 'near' | 'far'

export interface RevealRow {
  thing: number
  /** 1 to 3 or 5, by the subject's own taste. */
  place: number
  guessed: number
  hit: Hit
}

/** In the subject's order. The database scores the same way. */
export function revealRows(round: Pick<Round, 'ranking' | 'guess'>): RevealRow[] {
  return round.ranking.map((thing, i) => {
    const guessed = round.guess.indexOf(thing)
    const off = Math.abs(i - guessed)
    return {
      thing,
      place: i + 1,
      guessed: guessed + 1,
      hit: off === 0 ? 'exact' : off === 1 ? 'near' : 'far',
    }
  })
}

export const totalPoints = (rounds: readonly Round[]) =>
  rounds.reduce((sum, round) => sum + round.points, 0)

/**
 * The round with the most points and the one with the fewest; of equal ones the
 * earlier. Only `best` if all rounds have the same points.
 */
export function highlights(rounds: readonly Round[]): { best?: Round; worst?: Round } {
  let best: Round | undefined
  let worst: Round | undefined
  for (const round of rounds) {
    if (!best || round.points > best.points) best = round
    if (!worst || round.points < worst.points) worst = round
  }
  return { best, worst: worst && best && worst.points < best.points ? worst : undefined }
}
