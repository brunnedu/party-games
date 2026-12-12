import { describe, expect, it } from 'vitest'
import type { Game, Guess } from './api'
import { cardsOf, isGiving, mayGiveClue, mayGuess, mayStop } from './table'

const game = (over: Partial<Game> = {}): Game => ({
  phase: 'clue',
  step: 0,
  player_ids: ['a', 'b'],
  words: Array.from({ length: 25 }, (_, i) => `Wort ${i + 1}`),
  turns: 9,
  turns_left: 9,
  giver: null,
  done: [false, false],
  outcome: null,
  ...over,
})

const guess = (user_id: string, position: number, result: Guess['result']): Guess => ({
  seq: position,
  turn_no: 1,
  user_id,
  position,
  result,
})

describe('cards', () => {
  it('collects what happened to each word', () => {
    const cards = cardsOf(game(), [guess('a', 1, 'n'), guess('b', 1, 'g'), guess('a', 2, 'a')])
    expect(cards[0]).toMatchObject({ found: true, triedBy: ['a'], hit: false })
    expect(cards[1]).toMatchObject({ found: false, triedBy: [], hit: true })
  })
})

describe('roles', () => {
  it('lets either give the first clue, with the own key on the board', () => {
    for (const user of ['a', 'b']) {
      expect(mayGiveClue(game(), user)).toBe(true)
      expect(isGiving(game(), user)).toBe(true)
    }
  })

  it('lets the one who hears a clue guess without waiting', () => {
    expect([mayGuess(game(), 'a'), mayGuess(game(), 'b')]).toEqual([true, true])
    const next = game({ giver: 'a' })
    expect([mayGuess(next, 'a'), mayGuess(next, 'b')]).toEqual([false, true])
  })

  it('makes the other one guess, without the own key', () => {
    const running = game({ phase: 'guess', giver: 'a' })
    expect([mayGuess(running, 'a'), mayGuess(running, 'b')]).toEqual([false, true])
    expect([isGiving(running, 'a'), isGiving(running, 'b')]).toEqual([true, false])
  })

  it('lets only those with words left to find guess in sudden death', () => {
    const last = game({ phase: 'sudden_death', done: [true, false] })
    expect([mayGuess(last, 'a'), mayGuess(last, 'b')]).toEqual([true, false])
  })

  it('offers to stop only after a guess in this turn', () => {
    const running = game({ phase: 'guess', giver: 'a' })
    const snapshot = { game: running, keys: {}, clues: [], guesses: [] as Guess[] }
    expect(mayStop(snapshot, 'b')).toBe(false)
    expect(mayStop({ ...snapshot, guesses: [guess('b', 3, 'g')] }, 'b')).toBe(true)
    expect(mayStop({ ...snapshot, guesses: [guess('b', 3, 'g')] }, 'a')).toBe(false)
  })
})
