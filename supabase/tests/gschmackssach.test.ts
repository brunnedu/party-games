import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

const deck = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)
const IN_ORDER = [0, 1, 2, 3, 4]

async function startGame(topics = deck('k', 15)) {
  const room = await createRoom(t, 2, 'gschmackssach')
  const { users, roomId } = room
  const [host, guest] = users as [string, string]
  await t.call(host, 'gschmackssach_start', roomId, topics)

  const snap = (user: string = host) => t.call(user, 'gschmackssach_snapshot', roomId)
  const state = async () => (await snap()).game
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `gschmackssach_${fn}`, roomId, (await state()).step, ...args)
  const rank = (user: string, ranking: unknown = IN_ORDER) => act(user, 'rank', ranking)
  const next = (user: string) => act(user, 'next')
  /** The one whose taste it is, and the one who guesses. */
  const roles = async () => {
    const { subject_id } = await state()
    return { subject: subject_id as string, guesser: subject_id === host ? guest : host }
  }
  const round = async (ranking = IN_ORDER, guess = IN_ORDER) => {
    const { subject, guesser } = await roles()
    await rank(subject, ranking)
    await rank(guesser, guess)
  }
  const both = async () => {
    await next(host)
    await next(guest)
  }
  const status = async () =>
    (await t.db.query<{ status: string }>(`select status from public.rooms where id = $1`, [roomId]))
      .rows[0]!.status
  return { ...room, host, guest, snap, state, act, rank, next, roles, round, both, status }
}

describe('lobby and start', () => {
  it('needs exactly two players, and the host', async () => {
    const one = await createRoom(t, 1, 'gschmackssach')
    await expect(
      t.call(one.users[0]!, 'gschmackssach_start', one.roomId, deck('k', 10)),
    ).rejects.toThrow('not_enough_players')
    const two = await createRoom(t, 2, 'gschmackssach')
    await expect(t.call(randomUUID(), 'join_room', two.code, 'Dritte')).rejects.toThrow('room_full')
    await expect(
      t.call(two.users[1]!, 'gschmackssach_start', two.roomId, deck('k', 10)),
    ).rejects.toThrow('not_host')
  })

  it('lets only the host choose 1 to 4 sets, "k" by default', async () => {
    const room = await createRoom(t, 2, 'gschmackssach')
    const [host, guest] = room.users as [string, string]
    const sets = async () => (await t.call(guest, 'gschmackssach_lobby', room.roomId)).sets
    const choose = (user: string, value: unknown) =>
      t.call(user, 'gschmackssach_set_sets', room.roomId, value)

    expect(await sets()).toEqual(['k'])
    await expect(choose(guest, ['d'])).rejects.toThrow('not_host')
    for (const bad of [[], ['x'], ['k', 'k'], ['k', null], null]) {
      await expect(choose(host, bad)).rejects.toThrow('invalid_action')
    }
    await choose(host, ['k', 'p', 'd', 'n'])
    await choose(host, ['p', 'd'])
    expect(await sets()).toEqual(['p', 'd'])
    expect(await t.call(randomUUID(), 'gschmackssach_lobby', room.roomId)).toBeNull()

    await expect(
      t.call(host, 'gschmackssach_start', room.roomId, deck('k', 12)),
    ).rejects.toThrow('invalid_action')
    await t.call(host, 'gschmackssach_start', room.roomId, [...deck('p', 6), ...deck('d', 6)])
    await expect(choose(host, ['k'])).rejects.toThrow('wrong_phase')
  })

  it('wants at least 10 different topic ids of the chosen sets', async () => {
    const room = await createRoom(t, 2, 'gschmackssach')
    for (const bad of [
      deck('k', 9),
      [...deck('k', 10), 'k1'],
      [...deck('k', 10), 'd1'],
      [...deck('k', 10), 'k1234'],
      [...deck('k', 10), null],
      null,
    ]) {
      await expect(
        t.call(room.users[0]!, 'gschmackssach_start', room.roomId, bad),
      ).rejects.toThrow('invalid_action')
    }
  })

  it('draws who is first and shows the topic', async () => {
    const starters = new Set<string>()
    for (let i = 0; i < 40 && starters.size < 2; i++) {
      const g = await startGame()
      starters.add((await g.state()).subject_id === g.host ? 'host' : 'guest')
    }
    expect([...starters].sort()).toEqual(['guest', 'host'])
    const g = await startGame()
    const { topic_id, game, rounds, own_ranking, can_swap } = await g.snap()
    expect(topic_id).toBe('k1')
    expect(game).toMatchObject({ phase: 'ranking', round: 1, ready: [false, false] })
    expect(game).not.toHaveProperty('deck')
    expect({ rounds, own_ranking, can_swap }).toEqual({
      rounds: [],
      own_ranking: null,
      can_swap: true,
    })
  })
})

describe('ranking and secrecy', () => {
  it('accepts only an order of all 5 things', async () => {
    const g = await startGame()
    for (const bad of [
      [0, 1, 2, 3],
      [0, 1, 2, 3, 4, 4],
      [0, 1, 2, 3, 3],
      [1, 2, 3, 4, 5],
      [0, 1, 2, 3, null],
      null,
    ]) {
      await expect(g.rank(g.host, bad)).rejects.toThrow('invalid_action')
    }
  })

  it('hides a ranking from the other one until both are done', async () => {
    const g = await startGame()
    const { subject, guesser } = await g.roles()
    await g.rank(subject, [4, 3, 2, 1, 0])
    expect((await g.snap(subject)).own_ranking).toEqual([4, 3, 2, 1, 0])
    const seen = await g.snap(guesser)
    expect(seen.own_ranking).toBeNull()
    expect(seen.rounds).toEqual([])
    expect(await t.as(guesser, `select * from public.gschmackssach_picks`)).toEqual([])
    expect(await t.as(randomUUID(), `select * from public.gschmackssach_picks`)).toEqual([])
    await expect(g.rank(subject)).rejects.toThrow('wrong_phase')

    await g.rank(guesser, IN_ORDER)
    const after = await g.snap(guesser)
    expect(after.game).toMatchObject({ phase: 'reveal', ready: [false, false] })
    expect(after.rounds).toEqual([
      {
        round_no: 1,
        topic_id: 'k1',
        subject_id: subject,
        ranking: [4, 3, 2, 1, 0],
        guess: IN_ORDER,
        points: 2,
      },
    ])
  })

  it("keeps the other one's tap valid when one is done", async () => {
    const g = await startGame()
    const { step } = await g.state()
    await t.call(g.host, 'gschmackssach_rank', g.roomId, step, IN_ORDER)
    await t.call(g.guest, 'gschmackssach_rank', g.roomId, step, IN_ORDER)
    expect((await g.state()).phase).toBe('reveal')
  })

  it('gives no client a way to write', async () => {
    const g = await startGame()
    await expect(
      t.as(g.host, `update public.gschmackssach_games set round = 9`),
    ).rejects.toThrow('permission denied')
    await expect(
      t.as(g.host, `insert into public.gschmackssach_picks values ($1, $2, '{0}')`, [
        g.roomId,
        g.host,
      ]),
    ).rejects.toThrow('permission denied')
  })

  it('keeps outsiders out', async () => {
    const g = await startGame()
    await expect(
      t.call(randomUUID(), 'gschmackssach_rank', g.roomId, 0, IN_ORDER),
    ).rejects.toThrow('not_in_room')
    expect(await g.snap(randomUUID())).toBeNull()
  })
})

describe('points', () => {
  it.each([
    [[0, 1, 2, 3, 4], 10],
    [[1, 0, 2, 3, 4], 8],
    [[1, 0, 3, 2, 4], 6],
    [[1, 2, 3, 4, 0], 4],
    [[4, 3, 2, 1, 0], 2 + 0],
    [[2, 3, 4, 0, 1], 0],
  ])('scores the guess %j against 0 to 4 with %i', async (guess, points) => {
    const g = await startGame()
    await g.round(IN_ORDER, guess)
    expect((await g.snap()).rounds[0].points).toBe(points)
  })
})

describe('swapping the topic', () => {
  it('gives either player the next topic while nobody is done', async () => {
    const g = await startGame()
    const { step } = await g.state()
    await g.act(g.guest, 'swap')
    let snap = await g.snap()
    expect(snap.topic_id).toBe('k2')
    expect(snap.game.swapped_by).toBe(g.guest)
    // The other one's ranking of the old topic must not count.
    await expect(
      t.call(g.host, 'gschmackssach_rank', g.roomId, step, IN_ORDER),
    ).rejects.toThrow('wrong_phase')
    await g.act(g.host, 'swap')
    snap = await g.snap()
    expect(snap.topic_id).toBe('k3')

    await g.rank(g.host)
    await expect(g.act(g.host, 'swap')).rejects.toThrow('wrong_phase')
    await expect(g.act(g.guest, 'swap')).rejects.toThrow('wrong_phase')
  })

  it('keeps enough topics for the remaining rounds, and none comes twice', async () => {
    const g = await startGame(deck('k', 11))
    await g.act(g.host, 'swap')
    expect((await g.snap()).can_swap).toBe(false)
    await expect(g.act(g.host, 'swap')).rejects.toThrow('wrong_phase')
    const seen = ['k1']
    for (let i = 1; i <= 10; i++) {
      seen.push((await g.snap()).topic_id)
      await g.round()
      await g.both()
    }
    expect(new Set(seen).size).toBe(11)
    expect((await g.state()).phase).toBe('game_over')
    const { played } = await t.call(g.host, 'gschmackssach_lobby', g.roomId)
    expect(played.sort()).toEqual(deck('k', 11).sort())
  })
})

describe('rounds', () => {
  it('moves on only once both tapped "Weiter"', async () => {
    const g = await startGame()
    await expect(g.next(g.host)).rejects.toThrow('wrong_phase')
    const first = (await g.state()).subject_id
    await g.round()
    await g.next(g.host)
    await expect(g.next(g.host)).rejects.toThrow('wrong_phase')
    expect((await g.state()).phase).toBe('reveal')
    await g.next(g.guest)
    const state = await g.state()
    expect(state).toMatchObject({ phase: 'ranking', round: 2, ready: [false, false] })
    expect(state.subject_id).not.toBe(first)
  })

  it('runs 10 rounds with each as subject 5 times, then ends', async () => {
    const g = await startGame()
    const subjects: string[] = []
    for (let i = 1; i <= 10; i++) {
      subjects.push((await g.state()).subject_id)
      await g.round()
      expect(await g.status()).toBe('playing')
      await g.both()
    }
    expect(subjects.filter((s) => s === g.host)).toHaveLength(5)
    expect(subjects.filter((s) => s === g.guest)).toHaveLength(5)
    expect(await g.state()).toMatchObject({ phase: 'game_over', round: 10, left_early: false })
    expect(await g.status()).toBe('finished')
    expect((await g.snap()).rounds).toHaveLength(10)
    await expect(g.next(g.host)).rejects.toThrow('wrong_phase')
  })

  it('plays again with a clean sheet, and old taps do not count', async () => {
    const g = await startGame()
    const { step } = await g.state()
    for (let i = 1; i <= 10; i++) {
      await g.round()
      await g.both()
    }
    await t.call(g.host, 'gschmackssach_start', g.roomId, deck('k', 12))
    const snap = await g.snap()
    expect(snap.game).toMatchObject({ phase: 'ranking', round: 1 })
    expect(snap.game.step).toBeGreaterThan(step)
    expect(snap.rounds).toEqual([])
    await expect(
      t.call(g.host, 'gschmackssach_rank', g.roomId, step, IN_ORDER),
    ).rejects.toThrow('wrong_phase')
  })

  it('ends when someone leaves, and keeps the revealed rounds', async () => {
    const g = await startGame()
    await g.round()
    await g.both()
    await g.rank(g.host)
    await t.call(g.guest, 'leave_room', g.roomId)
    const snap = await g.snap()
    expect(snap.game).toMatchObject({ phase: 'game_over', left_early: true })
    expect(snap.rounds).toHaveLength(1)
    expect(snap.own_ranking).toBeNull()
    expect(await g.status()).toBe('finished')
  })
})

describe('3 things per topic', () => {
  async function three() {
    const room = await createRoom(t, 2, 'gschmackssach')
    const [host, guest] = room.users as [string, string]
    await t.call(host, 'gschmackssach_set_size', room.roomId, 3)
    await t.call(host, 'gschmackssach_start', room.roomId, deck('k', 12))
    const rank = (user: string, ranking: number[]) =>
      t.call(user, 'gschmackssach_rank', room.roomId, 0, ranking)
    const snap = () => t.call(host, 'gschmackssach_snapshot', room.roomId)
    return { ...room, host, guest, rank, snap }
  }

  it('is chosen by the host, 5 by default', async () => {
    const room = await createRoom(t, 2, 'gschmackssach')
    const [host, guest] = room.users as [string, string]
    const lobby = () => t.call(guest, 'gschmackssach_lobby', room.roomId)
    expect((await lobby()).size).toBe(5)
    await expect(t.call(guest, 'gschmackssach_set_size', room.roomId, 3)).rejects.toThrow('not_host')
    for (const bad of [4, null]) {
      await expect(t.call(host, 'gschmackssach_set_size', room.roomId, bad)).rejects.toThrow(
        'invalid_action',
      )
    }
    await t.call(host, 'gschmackssach_set_size', room.roomId, 3)
    expect(await lobby()).toMatchObject({ size: 3, sets: ['k'] })
    await t.call(host, 'gschmackssach_set_sets', room.roomId, ['d'])
    expect(await lobby()).toMatchObject({ size: 3, sets: ['d'] })
  })

  it('wants the first 3 things from both, and scores them', async () => {
    const g = await three()
    expect((await g.snap()).game.size).toBe(3)
    for (const bad of [[0, 1, 2, 3, 4], [0, 1, 3], [0, 1, 1]]) {
      await expect(g.rank(g.host, bad)).rejects.toThrow('invalid_action')
    }
    await g.rank(g.host, [2, 0, 1])
    await g.rank(g.guest, [2, 0, 1])
    expect((await g.snap()).rounds[0].points).toBe(6)
  })

  it('accepts the topics of the annoyances set', async () => {
    const room = await createRoom(t, 2, 'gschmackssach')
    const host = room.users[0]!
    await t.call(host, 'gschmackssach_set_sets', room.roomId, ['n'])
    await t.call(host, 'gschmackssach_start', room.roomId, deck('n', 10))
    expect((await t.call(host, 'gschmackssach_snapshot', room.roomId)).topic_id).toBe('n1')
  })
})
