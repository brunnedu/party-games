import { describe, expect, it } from 'vitest'
import type { Piece, Snapshot } from './api'
import { escaper, randomGood, targets, turned } from './table'

const piece = (piece_id: number, owner: string, square: number): Piece => ({
  piece_id,
  owner,
  square,
})

describe('the own view', () => {
  it("is turned around for the second player, whose exits are on the first one's side", () => {
    expect([turned(25, 0), turned(10, 1), turned(30, 1), turned(35, 1)]).toEqual([25, 25, 5, 0])
  })
})

describe('targets', () => {
  it('are the neighbours without an own ghost, and none across an edge', () => {
    const pieces = [piece(1, 'a', 11), piece(2, 'a', 5), piece(3, 'b', 17)]
    expect(targets(pieces, pieces[0]!).sort((x, y) => x - y)).toEqual([10, 17])
    expect(targets(pieces, pieces[1]!).sort((x, y) => x - y)).toEqual([4])
  })
})

describe('exits', () => {
  const snapshot = (turn: string): Snapshot => ({
    game: {
      phase: 'play', step: 1, player_ids: ['a', 'b'], ready: [true, true], turn,
      took_good: [0, 0], took_bad: [0, 0], last_move: null, draw_offer: null, outcome: null,
    },
    pieces: [piece(1, 'a', 0), piece(2, 'a', 5), piece(9, 'b', 35), piece(10, 'b', 30)],
    kinds: { 1: 'good', 2: 'bad', 9: 'good' },
  })

  it('open only for an own good ghost on a far corner, on the own turn', () => {
    expect(escaper(snapshot('a'), 'a', 0)?.piece_id).toBe(1)
    expect(escaper(snapshot('a'), 'a', 5)).toBeUndefined()
    expect(escaper(snapshot('b'), 'a', 0)).toBeUndefined()
    // The second player's top left is square 35.
    expect(escaper(snapshot('b'), 'b', 0)?.piece_id).toBe(9)
  })
})

describe('a random setup', () => {
  it('picks 4 different start squares', () => {
    const home = [25, 26, 27, 28, 31, 32, 33, 34]
    for (let i = 0; i < 50; i++) {
      const good = randomGood(home)
      expect(new Set(good).size).toBe(4)
      expect(good.every((square) => home.includes(square))).toBe(true)
    }
  })
})
