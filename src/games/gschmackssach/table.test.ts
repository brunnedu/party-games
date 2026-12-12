import { describe, expect, it } from 'vitest'
import type { Round } from './api'
import { completeRanking, highlights, noSlots, revealRows, tapThing, totalPoints } from './table'
import { buildDeck, findTopic, SETS, shownThings, TOPICS } from './topics'

const round = (round_no: number, points: number) => ({ round_no, points }) as Round

describe('tapping the order', () => {
  it('numbers things in the order tapped, and a second tap removes the number', () => {
    let slots = [3, 1, 4].reduce(tapThing, noSlots(5))
    expect(slots).toEqual([3, 1, 4, null, null])
    slots = tapThing(slots, 1)
    expect(slots).toEqual([3, null, 4, null, null])
    slots = tapThing(slots, 0)
    expect(slots).toEqual([3, 0, 4, null, null])
    expect(completeRanking(slots)).toBeUndefined()
    expect(completeRanking([1, 2].reduce(tapThing, slots))).toEqual([3, 0, 4, 1, 2])
  })
})

describe('3 of the 5 things', () => {
  it('are the first 3', () => {
    expect(shownThings(3)).toEqual([0, 1, 2])
    expect(shownThings(5)).toEqual([0, 1, 2, 3, 4])
  })
})

describe('the reveal', () => {
  it('lists the subject’s order with each guess marked', () => {
    expect(revealRows({ ranking: [2, 0, 1, 3, 4], guess: [2, 1, 0, 4, 3] })).toEqual([
      { thing: 2, place: 1, guessed: 1, hit: 'exact' },
      { thing: 0, place: 2, guessed: 3, hit: 'near' },
      { thing: 1, place: 3, guessed: 2, hit: 'near' },
      { thing: 3, place: 4, guessed: 5, hit: 'near' },
      { thing: 4, place: 5, guessed: 4, hit: 'near' },
    ])
    expect(revealRows({ ranking: [0, 1, 2, 3, 4], guess: [4, 3, 2, 1, 0] }).map((r) => r.hit))
      .toEqual(['far', 'far', 'exact', 'far', 'far'])
  })

  it('adds up and picks the best and the furthest off', () => {
    const rounds = [round(1, 4), round(2, 8), round(3, 2), round(4, 8), round(5, 2)]
    expect(totalPoints(rounds)).toBe(24)
    expect(highlights(rounds)).toEqual({ best: rounds[1], worst: rounds[2] })
    expect(highlights([rounds[0]!, round(2, 4)])).toEqual({ best: rounds[0], worst: undefined })
    expect(highlights([])).toEqual({ best: undefined, worst: undefined })
  })
})

describe('topics', () => {
  const all = SETS.flatMap((set) => TOPICS[set])

  it('has 40 per set, with ids the database accepts', () => {
    for (const set of SETS) expect(TOPICS[set]).toHaveLength(40)
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length)
    for (const { id } of all) expect(id).toMatch(/^[kpdn][0-9]{1,3}$/)
  })

  it('has 5 different, short things each, and no title twice', () => {
    expect(new Set(all.map((t) => t.title)).size).toBe(all.length)
    for (const topic of all) {
      expect(new Set(topic.things).size, topic.id).toBe(5)
      expect(topic.title.length, topic.id).toBeLessThanOrEqual(60)
      for (const thing of topic.things) expect(thing.length, thing).toBeLessThanOrEqual(30)
      expect(topic.title + topic.things.join()).not.toContain('ß')
    }
  })

  it('shuffles the chosen sets, unseen topics first', () => {
    const played = TOPICS.k.slice(0, 35).map((t) => t.id)
    const deck = buildDeck(['k', 'd'], played)
    expect(deck).toHaveLength(80)
    expect(new Set(deck).size).toBe(80)
    expect(deck.every((id) => /^[kd]/.test(id) && findTopic(id))).toBe(true)
    expect(deck.slice(0, 45).some((id) => played.includes(id))).toBe(false)
    expect(buildDeck(['k'], [], () => 0)).not.toEqual(buildDeck(['k'], [], () => 0.99))
  })
})
