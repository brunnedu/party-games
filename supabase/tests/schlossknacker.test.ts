import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

type Maker = 'player' | 'circle' | 'app'

async function setup(maker: Maker, n = 3) {
  const room = await createRoom(t, n, 'schlossknacker')
  const { users, roomId } = room
  const host = users[0]!
  await t.call(host, 'schlossknacker_set_settings', roomId, maker)
  await t.call(host, 'schlossknacker_start', roomId)
  const snap = (user = host) => t.call(user, 'schlossknacker_snapshot', roomId)
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `schlossknacker_${fn}`, roomId, (await snap()).game.step, ...args)
  const lock = async (viewer: string, player: string) =>
    (await snap(viewer)).locks.find((l: any) => l.player_id === player)
  const guess = async (user: string, code: number[]) =>
    act(user, 'guess', (await lock(user, user)).count + 1, code)
  const secret = async (player: string): Promise<number[]> =>
    (await t.db.query<{ code: number[] }>(
      'select code from private.schlossknacker_locks where room_id = $1 and player_id = $2',
      [roomId, player],
    )).rows[0]!.code
  /** A guess that is certainly not the code. */
  const miss = async (user: string) => {
    const code = await secret(user)
    await guess(user, code.map((c) => (c + 1) % 6))
  }
  const solve = async (user: string) => guess(user, await secret(user))
  return { ...room, host, snap, act, lock, guess, miss, solve, secret }
}

describe('hints', () => {
  it('counts the right places and the right colours elsewhere', async () => {
    const hint = async (code: number[], guess: number[]) =>
      (await t.db.query<{ h: any }>('select private.schlossknacker_hint($1, $2) as h', [code, guess]))
        .rows[0]!.h
    expect(await hint([0, 1, 2, 3], [0, 1, 2, 3])).toMatchObject({ exact: 4, near: 0 })
    expect(await hint([0, 1, 2, 3], [3, 2, 1, 0])).toMatchObject({ exact: 0, near: 4 })
    expect(await hint([0, 0, 1, 2], [0, 1, 0, 0])).toMatchObject({ exact: 1, near: 2 })
    expect(await hint([5, 5, 5, 5], [5, 0, 0, 0])).toMatchObject({ exact: 1, near: 0 })
  })
})

describe('making codes', () => {
  it('in a circle: one code each, never your own, then the guessing starts', async () => {
    const g = await setup('circle', 4)
    const { locks, game } = await g.snap()
    expect(game.phase).toBe('setting')
    expect(new Set(locks.map((l: any) => l.setter_id)).size).toBe(4)
    expect(locks.every((l: any) => l.setter_id !== l.player_id)).toBe(true)
    await expect(g.act(g.host, 'set_code', [0, 1, 2])).rejects.toThrow('invalid_action')
    await expect(g.act(g.host, 'set_code', [0, 1, 2, 6])).rejects.toThrow('invalid_action')
    for (const [i, user] of g.users.entries()) await g.act(user, 'set_code', [i, i, i, i])
    expect((await g.snap()).game.phase).toBe('guessing')
    const target = locks.find((l: any) => l.setter_id === g.host).player_id
    expect((await g.lock(g.host, target)).code).toEqual([0, 0, 0, 0])
    expect((await g.lock(target, target)).code).toBeNull()
  })

  it('by one player: the others crack it, and the turn moves on', async () => {
    const g = await setup('player')
    const first = (await g.snap()).game.maker_id
    const others = g.users.filter((u) => u !== first)
    expect((await g.snap()).locks.map((l: any) => l.player_id).sort()).toEqual([...others].sort())
    await expect(g.act(others[0]!, 'set_code', [1, 2, 3, 4])).rejects.toThrow('wrong_role')
    await g.act(first, 'set_code', [1, 2, 3, 4])
    expect((await g.lock(others[0]!, others[0]!)).code).toBeNull()
    for (const u of others) await g.solve(u)
    expect((await g.snap()).scores[first]).toBeUndefined()
    await g.act(g.host, 'next_round')
    const second = (await g.snap()).game.maker_id
    expect(second).not.toBe(first)
  })

  it('by the app: the same code for all, hidden from all', async () => {
    const g = await setup('app')
    const [a, b] = g.users as [string, string]
    expect((await g.snap()).game.phase).toBe('guessing')
    expect(await g.secret(a)).toEqual(await g.secret(b))
    expect((await g.lock(a, a)).code).toBeNull()
    expect((await g.lock(a, b)).code).toBeNull()
  })

  it('lets the host fill in missing codes', async () => {
    const g = await setup('circle')
    await expect(g.act(g.users[1]!, 'fill')).rejects.toThrow('not_host')
    await g.act(g.host, 'fill')
    expect((await g.snap()).game.phase).toBe('guessing')
  })
})

describe('guessing', () => {
  it('shows others only the count and the best hint until you are done', async () => {
    const g = await setup('app')
    const [a, b] = g.users as [string, string]
    await g.miss(a)
    const seen = await g.lock(b, a)
    expect(seen).toMatchObject({ count: 1, guesses: null, code: null })
    expect(seen.best).toHaveProperty('exact')
    await g.solve(b)
    expect((await g.lock(b, a)).guesses).toHaveLength(1)
    await expect(g.guess(b, [0, 0, 0, 0])).rejects.toThrow('wrong_phase')
  })

  it('refuses a double tap', async () => {
    const g = await setup('app')
    await g.act(g.host, 'guess', 1, [0, 0, 0, 0])
    await expect(g.act(g.host, 'guess', 1, [1, 1, 1, 1])).rejects.toThrow('wrong_phase')
  })

  it('ranks by guesses, then time, and ends after ten', async () => {
    const g = await setup('app')
    const [a, b, c] = g.users as [string, string, string]
    await g.miss(a)
    await g.solve(a)
    await g.solve(b)
    for (let i = 0; i < 10; i++) await g.miss(c)
    const { game, locks, scores } = await g.snap()
    expect(game.phase).toBe('result')
    expect(locks.map((l: any) => l.player_id)).toEqual([b, a, c])
    expect(scores).toEqual({ [a]: 1, [b]: 2, [c]: 0 })
  })

  it('lets the host end the round', async () => {
    const g = await setup('app')
    await g.solve(g.users[1]!)
    await g.act(g.host, 'end_round')
    expect((await g.snap()).scores[g.users[1]!]).toBe(2)
  })
})

describe('leaving and secrecy', () => {
  it('draws the code of someone who leaves before making it', async () => {
    const g = await setup('circle')
    const leaver = g.users[2]!
    await g.act(g.users[0]!, 'set_code', [0, 0, 0, 0])
    await g.act(g.users[1]!, 'set_code', [1, 1, 1, 1])
    await t.call(leaver, 'leave_room', g.roomId)
    const { game, locks } = await g.snap()
    expect(game.phase).toBe('guessing')
    expect(locks).toHaveLength(2)
  })

  it('keeps the tables closed and outsiders out', async () => {
    const g = await setup('app')
    await expect(t.as(g.host, 'select * from private.schlossknacker_locks')).rejects.toThrow()
    await expect(t.as(g.host, 'select * from public.schlossknacker_games')).rejects.toThrow(
      /permission denied/,
    )
    expect(await t.call(crypto.randomUUID(), 'schlossknacker_snapshot', g.roomId)).toBeNull()
  })
})
