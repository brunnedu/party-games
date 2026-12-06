import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

async function setup(n = 3) {
  const room = await createRoom(t, n, 'wer-bin-ich')
  const { users, roomId } = room
  const host = users[0]!
  await t.call(host, 'werbinich_start', roomId)
  const snap = (user = host) => t.call(user, 'werbinich_snapshot', roomId)
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `werbinich_${fn}`, roomId, (await snap()).game.round_no, ...args)
  const entry = async (viewer: string, player: string) =>
    (await snap(viewer)).entries.find((e: any) => e.player_id === player)
  const give = (from: string, to: string, name: string, before: string | null = null) =>
    act(from, 'set', to, name, before)
  /** The next one gives each player a character, then the questions start. */
  const begin = async () => {
    for (const [i, u] of users.entries()) await give(users[(i + 1) % n]!, u, `Figur ${i}`)
    await act(host, 'begin')
  }
  const solve = async (user: string) => {
    await act(user, 'claim', true)
    await act(users.find((u) => u !== user)!, 'judge', user, true)
  }
  return { ...room, host, snap, act, entry, give, begin, solve }
}

describe('giving characters', () => {
  it('hides your own character, also from a direct look at the table', async () => {
    const g = await setup()
    const [a, b] = g.users as [string, string]
    await g.give(a, b, '  Roger Federer ')
    expect((await g.entry(a, b)).character).toBe('Roger Federer')
    expect(await g.entry(b, b)).toMatchObject({ character: null, author_id: a })
    await expect(t.as(b, 'select * from private.werbinich_entries')).rejects.toThrow()
  })

  it('lets others change and remove it, but never the owner', async () => {
    const g = await setup()
    const [a, b, c] = g.users as [string, string, string]
    await g.give(a, b, 'Heidi')
    await expect(g.give(c, b, 'Peter')).rejects.toThrow('werbinich_changed')
    await g.give(c, b, 'Peter', 'Heidi')
    await expect(g.give(b, b, 'Ich', null)).rejects.toThrow('wrong_role')
    await expect(g.act(b, 'remove', b)).rejects.toThrow('wrong_role')
    await g.act(a, 'remove', b)
    expect(await g.entry(a, b)).toBeUndefined()
    await expect(g.give(a, b, ' ')).rejects.toThrow('werbinich_invalid')
  })

  it('starts the questions only when everyone has one, and then locks them', async () => {
    const g = await setup()
    const [a, b] = g.users as [string, string]
    await expect(g.act(g.host, 'begin')).rejects.toThrow('werbinich_missing')
    await g.begin()
    const { character } = await g.entry(a, b)
    await expect(g.give(a, b, 'Neu', character)).rejects.toThrow('werbinich_changed')
    await expect(g.act(a, 'remove', b)).rejects.toThrow('wrong_phase')
  })

  it('lets a late joiner be given one', async () => {
    const g = await setup(2)
    await g.begin()
    const late = crypto.randomUUID()
    await t.call(late, 'join_room', g.code, 'Spät')
    await g.give(g.host, late, 'Yeti')
    expect((await g.entry(g.host, late)).character).toBe('Yeti')
  })
})

describe('guessing', () => {
  it('needs someone else to confirm', async () => {
    const g = await setup()
    const [a, b] = g.users as [string, string]
    await g.begin()
    await g.act(a, 'claim', true)
    expect(await g.entry(a, a)).toMatchObject({ claimed: true, character: null })
    await expect(g.act(a, 'judge', a, true)).rejects.toThrow('wrong_role')
    await g.act(b, 'judge', a, false)
    expect(await g.entry(a, a)).toMatchObject({ claimed: false, outcome: null })
    await g.solve(a)
    expect(await g.entry(a, a)).toMatchObject({ outcome: 'solved', character: 'Figur 0' })
  })

  it('ranks by the time of the claim and scores one point per player beaten', async () => {
    const g = await setup()
    const [a, b, c] = g.users as [string, string, string]
    await g.begin()
    await g.act(b, 'claim', true)
    await g.act(a, 'claim', true)
    // Confirmed in the other order.
    await g.act(c, 'judge', a, true)
    await g.act(c, 'judge', b, true)
    await g.act(c, 'give_up')
    const result = await g.snap()
    expect(result.game.phase).toBe('result')
    expect(result.entries.map((e: any) => e.player_id)).toEqual([b, a, c])
    expect(result.scores).toEqual({ [b]: 2, [a]: 1, [c]: 0 })
    await g.act(g.host, 'next_round')
    expect((await g.snap()).entries).toEqual([])
  })

  it('ends when the last open player leaves, or when the host says so', async () => {
    const g = await setup()
    await g.begin()
    await g.solve(g.users[0]!)
    await g.solve(g.users[1]!)
    await t.call(g.users[2]!, 'leave_room', g.roomId)
    expect((await g.snap()).game.phase).toBe('result')

    const h = await setup()
    await h.begin()
    await expect(h.act(h.users[1]!, 'end_round')).rejects.toThrow('not_host')
    await h.act(h.host, 'end_round')
    expect((await h.snap()).game.phase).toBe('result')
  })

  it('shows outsiders nothing', async () => {
    const g = await setup()
    expect(await g.snap(crypto.randomUUID())).toBeNull()
  })
})
