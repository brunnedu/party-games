import { describe, expect, it } from 'vitest'
import type { GameDefinition } from '../core/game'
import { fitsGroup } from './fits'

const game = (extra: Partial<GameDefinition>) =>
  ({ minPlayers: 3, maxPlayers: 10, ...extra }) as GameDefinition

describe('fitsGroup', () => {
  it('goes by the player limits', () => {
    expect([2, 3, 10, 11].map((n) => fitsGroup(game({}), n))).toEqual([false, true, true, false])
  })

  it('goes by people where phones differ', () => {
    const teams = game({ minPlayers: 1, people: [4, Infinity] })
    expect([3, 4, 12].map((n) => fitsGroup(teams, n))).toEqual([false, true, true])
  })
})
