import { describe, expect, it } from 'vitest'
import { ALL_ON, roleSetup } from './roles'

describe('roleSetup', () => {
  it('deals 1 wolf to 5 and 6, 2 to 7 to 10, 3 to 11 and 12', () => {
    const wolves = (n: number) => roleSetup(n, ALL_ON).werewolf
    expect([5, 6, 7, 10, 11, 12].map(wolves)).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('fills up with villagers, and drops the roles that are off', () => {
    expect(roleSetup(5, ALL_ON)).toEqual({
      werewolf: 1, seer: 1, witch: 1, hunter: 1, villager: 1,
    })
    expect(roleSetup(7, { seer: false, witch: true, hunter: false })).toEqual({
      werewolf: 2, seer: 0, witch: 1, hunter: 0, villager: 4,
    })
  })
})
