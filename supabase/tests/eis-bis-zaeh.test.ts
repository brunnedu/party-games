import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

async function startGame(n = 4, reorder?: (users: string[]) => string[]) {
  const room = await createRoom(t, n, 'eis-bis-zaeh')
  const { users, roomId } = room
  const host = users[0]!
  if (reorder) await t.call(host, 'zaeh_set_settings', roomId, reorder(users), null)
  await t.call(host, 'zaeh_start', roomId)

  const snap = (user: string) => t.call(user, 'zaeh_snapshot', roomId)
  // Somebody who is still in the room.
  const state = async () => {
    const { rows } = await t.db.query<any>('select * from zaeh_games where room_id = $1', [roomId])
    return rows[0]
  }
  const step = async () => (await state()).step as number
  const claim = async (user: string, id: string | null = 'k1') =>
    t.call(
      user,
      'zaeh_claim',
      roomId,
      await step(),
      id,
      id && 'Frage?',
      id && 'wenig',
      id && 'viel',
    )
  const answer = async (user: string, text: string) =>
    t.call(user, 'zaeh_answer', roomId, await step(), text)
  const reveal = async (captain: string, player: string) =>
    t.call(captain, 'zaeh_reveal', roomId, await step(), player, (await state()).reveals.length)
  const cancel = async (user: string) => t.call(user, 'zaeh_cancel', roomId, await step())
  const numberOf = async (user: string) => (await snap(user)).own_number as number
  /** The round's players from the lowest number to the highest. */
  const sorted = async () => {
    const players = (await state()).player_ids as string[]
    const numbered = []
    for (const p of players) numbered.push([await numberOf(p), p] as const)
    return numbered.sort((a, b) => a[0] - b[0]).map(([, p]) => p)
  }
  const roomRow = async () =>
    (await t.db.query<any>('select * from rooms where id = $1', [roomId])).rows[0]
  return {
    ...room,
    host,
    snap,
    state,
    step,
    claim,
    answer,
    reveal,
    cancel,
    numberOf,
    sorted,
    roomRow,
  }
}

describe('lobby', () => {
  it('lets only the host set the order and the questions', async () => {
    const { users, roomId } = await createRoom(t, 3, 'eis-bis-zaeh')
    const lobby = () => t.call(users[1]!, 'zaeh_lobby', roomId)
    expect(await lobby()).toEqual({ order_ids: users, decks: 'classic', played: [] })
    const reversed = [...users].reverse()
    await expect(t.call(users[1]!, 'zaeh_set_settings', roomId, reversed, null)).rejects.toThrow(
      'not_host',
    )
    await t.call(users[0]!, 'zaeh_set_settings', roomId, reversed, null)
    await t.call(users[0]!, 'zaeh_set_settings', roomId, null, 'mixed')
    expect(await lobby()).toEqual({ order_ids: reversed, decks: 'mixed', played: [] })
    await expect(
      t.call(users[0]!, 'zaeh_set_settings', roomId, [users[0]], null),
    ).rejects.toThrow('players_changed')
    await expect(t.call(users[0]!, 'zaeh_set_settings', roomId, null, 'all')).rejects.toThrow(
      'invalid_action',
    )
    expect(await t.call(randomUUID(), 'zaeh_lobby', roomId)).toBeNull()
  })

  it('needs 3 players', async () => {
    const two = await createRoom(t, 2, 'eis-bis-zaeh')
    await expect(t.call(two.users[0]!, 'zaeh_start', two.roomId)).rejects.toThrow(
      'not_enough_players',
    )
  })
})

describe('captain and numbers', () => {
  it('lets anyone become captain, and only the first one', async () => {
    const g = await startGame(4)
    const [, b, c] = g.users as [string, string, string]
    const stale = await g.step()
    await g.claim(c)
    expect((await g.state()).captain_id).toBe(c)
    await expect(
      t.call(b, 'zaeh_claim', g.roomId, stale, 'k2', 'Andere?', 'a', 'b'),
    ).rejects.toThrow('wrong_phase')
    await expect(g.claim(b)).rejects.toThrow('wrong_phase')
  })

  it('answers in seating order, starting with the captain', async () => {
    const g = await startGame(4, (u) => [u[2]!, u[0]!, u[3]!, u[1]!])
    await g.claim(g.users[3]!)
    expect((await g.state()).player_ids).toEqual([g.users[3], g.users[1], g.users[2], g.users[0]])
  })

  it('deals everyone a different number, the captain included, up to 10', async () => {
    for (const n of [3, 9, 10]) {
      const g = await startGame(n)
      await g.claim(g.users[1]!)
      const numbers = []
      for (const user of g.users) numbers.push(await g.numberOf(user))
      expect(new Set(numbers).size).toBe(n)
      for (const number of numbers) {
        expect(number).toBeGreaterThanOrEqual(1)
        expect(number).toBeLessThanOrEqual(10)
      }
    }
  })

  it('shows nobody else’s number, even directly, and blocks writes', async () => {
    const g = await startGame(4)
    await g.claim(g.users[0]!)
    for (const user of g.users) {
      const rows = await t.as<any>(user, 'select * from zaeh_numbers where room_id = $1', [
        g.roomId,
      ])
      expect(rows.map((r) => r.player_id)).toEqual([user])
    }
    for (const table of [
      'zaeh_settings',
      'zaeh_games',
      'zaeh_numbers',
      'zaeh_history',
      'zaeh_played',
    ]) {
      expect(await t.as(randomUUID(), `select * from ${table}`)).toEqual([])
      await expect(t.as(g.users[1]!, `delete from ${table}`)).rejects.toThrow(/permission denied/)
    }
    expect(await g.snap(randomUUID())).toBeNull()
    await expect(t.as(g.host, 'select private.zaeh_end($1)', [g.roomId])).rejects.toThrow(
      /permission denied/,
    )
  })

  it('only accepts questions from the chosen decks, but always your own', async () => {
    const g = await startGame(3)
    await expect(g.claim(g.host, 'a1')).rejects.toThrow('zaeh_deck_not_selected')
    await expect(g.claim(g.host, 'x1')).rejects.toThrow('invalid_action')
    await g.claim(g.host, null)
    expect(await g.state()).toMatchObject({ question_id: null, question: null })
    await expect(
      t.call(g.host, 'zaeh_set_settings', g.roomId, null, 'adult'),
    ).rejects.toThrow('wrong_phase')
    await g.cancel(g.host)
    await t.call(g.host, 'zaeh_set_settings', g.roomId, null, 'adult')
    await expect(g.claim(g.host, 'k1')).rejects.toThrow('zaeh_deck_not_selected')
    await g.claim(g.host, 'a1')
    // The seating order stays as it is during a game.
    await g.cancel(g.host)
    await expect(
      t.call(g.host, 'zaeh_set_settings', g.roomId, g.users, null),
    ).rejects.toThrow('wrong_phase')
  })

  it('limits the length of a typed question', async () => {
    const g = await startGame(3)
    await expect(
      t.call(g.host, 'zaeh_claim', g.roomId, await g.step(), null, 'x'.repeat(201)),
    ).rejects.toThrow('zaeh_question_too_long')
    await t.call(g.host, 'zaeh_claim', g.roomId, await g.step(), null, '  Eigene?  ')
    expect((await g.state()).question).toBe('Eigene?')
  })
})

describe('answers', () => {
  it('are optional, shown to everyone and fixed once a number is revealed', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.claim(a)
    await g.answer(b, ' Erste ')
    await g.answer(b, 'Zweite')
    await g.answer(c, 'Weg')
    await g.answer(c, '  ')
    expect((await g.snap(a)).game.answers).toEqual({ [b]: 'Zweite' })
    await expect(g.answer(b, 'x'.repeat(101))).rejects.toThrow('invalid_answer')
    await g.reveal(a, c)
    await expect(g.answer(b, 'Zu spät')).rejects.toThrow('zaeh_reveal_started')
  })
})

describe('revealing and counting', () => {
  it('is only for the captain, one player at a time', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.claim(a)
    await expect(g.reveal(b, c)).rejects.toThrow('wrong_role')
    const step = await g.step()
    await t.call(a, 'zaeh_reveal', g.roomId, step, b, 0)
    // A double tap, on the same or on another player.
    await expect(t.call(a, 'zaeh_reveal', g.roomId, step, b, 0)).rejects.toThrow('wrong_phase')
    await expect(t.call(a, 'zaeh_reveal', g.roomId, step, c, 0)).rejects.toThrow('wrong_phase')
    await expect(g.reveal(a, b)).rejects.toThrow('wrong_phase')
    expect((await g.state()).reveals).toEqual([
      { player_id: b, number: await g.numberOf(b), mistake: false },
    ])
  })

  it('gives only unicorns for the right order, and marks the question played', async () => {
    const g = await startGame(5)
    await g.claim(g.users[2]!, 'k7')
    await g.answer(g.users[0]!, 'Getippt')
    for (const p of await g.sorted()) await g.reveal(g.users[2]!, p)
    expect(await g.state()).toMatchObject({
      phase: 'done',
      rounds_played: 1,
      unicorns: 5,
      poops: 0,
      captain_ids: [g.users[2]],
    })
    const snapshot = await g.snap(g.users[0]!)
    expect(snapshot.played).toEqual(['k7'])
    expect(snapshot.own_number).toBeNull()
    expect(snapshot.history).toHaveLength(1)
    expect(snapshot.history[0].reveals).toHaveLength(5)
    expect(
      snapshot.history[0].reveals.find((r: any) => r.player_id === g.users[0]).answer,
    ).toBe('Getippt')
  })

  it('counts a poop for every number lower than the one just before', async () => {
    const g = await startGame(4)
    const captain = g.users[0]!
    await g.claim(captain)
    const [low, second, third, high] = (await g.sorted()) as [string, string, string, string]
    // high, low (mistake), third, second (mistake)
    for (const p of [high, low, third, second]) await g.reveal(captain, p)
    expect(await g.state()).toMatchObject({ unicorns: 2, poops: 2 })
    expect((await g.state()).reveals.map((r: any) => r.mistake)).toEqual([
      false,
      true,
      false,
      true,
    ])
    // The totals add up over rounds, and there is no end.
    for (let round = 0; round < 6; round++) {
      await g.claim(g.users[1]!, null)
      for (const p of await g.sorted()) await g.reveal(g.users[1]!, p)
    }
    expect(await g.state()).toMatchObject({
      phase: 'done',
      rounds_played: 7,
      unicorns: 26,
      poops: 2,
      captain_ids: [captain, g.users[1]],
    })
  })
})

describe('cancelling, joining and leaving', () => {
  it('lets the captain cancel until the first reveal, and the host always', async () => {
    const g = await startGame(4)
    const [, b, c] = g.users as [string, string, string]
    await g.claim(b, 'k3')
    await expect(g.cancel(c)).rejects.toThrow('wrong_role')
    await g.cancel(b)
    expect(await g.state()).toMatchObject({ phase: 'choosing', captain_id: null, question: null })
    await g.claim(b)
    await g.reveal(b, c)
    await expect(g.cancel(b)).rejects.toThrow('zaeh_reveal_started')
    await g.cancel(g.host)
    // A cancelled round counts for nothing.
    expect(await g.state()).toMatchObject({ rounds_played: 0, unicorns: 0, captain_ids: [] })
    expect((await g.snap(g.host)).played).toEqual([])
    expect((await g.snap(g.host)).own_number).toBeNull()
  })

  it('lets people join only between rounds, and appends them to the order', async () => {
    const g = await startGame(3)
    const late = randomUUID()
    await g.claim(g.host)
    await expect(t.call(late, 'join_room', g.code, 'Spät')).rejects.toThrow('game_running')
    for (const p of await g.sorted()) await g.reveal(g.host, p)
    await t.call(late, 'join_room', g.code, 'Spät')
    await g.claim(late)
    expect((await g.state()).player_ids).toEqual([late, ...g.users])
  })

  it('drops the round if the captain leaves', async () => {
    const g = await startGame(4)
    await g.claim(g.users[1]!)
    await t.call(g.users[1]!, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'choosing', captain_id: null })
    expect((await g.roomRow()).open_to_join).toBe(true)
  })

  it('goes on if another player leaves, and finishes if only they were left', async () => {
    const g = await startGame(5)
    const captain = g.users[0]!
    await g.claim(captain)
    await g.answer(g.users[1]!, 'Hallo')
    await t.call(g.users[1]!, 'leave_room', g.roomId)
    expect((await g.state()).player_ids).toHaveLength(4)
    expect((await g.state()).answers).toEqual({})
    const order = await g.sorted()
    const last = order.find((p) => p !== captain && p === order.at(-1)) ?? order.at(-2)!
    for (const p of order.filter((p) => p !== last)) await g.reveal(captain, p)
    expect((await g.state()).phase).toBe('round')
    await t.call(captain, 'kick_player', g.roomId, last)
    expect(await g.state()).toMatchObject({ phase: 'done', rounds_played: 1, unicorns: 3 })
  })

  it('ends below 3 players, keeping the totals', async () => {
    const g = await startGame(3)
    await g.claim(g.host)
    for (const p of await g.sorted()) await g.reveal(g.host, p)
    await t.call(g.users[2]!, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', unicorns: 3 })
    expect((await g.roomRow()).status).toBe('finished')
  })

  it('lets only the host finish, and starts afresh while remembering played questions', async () => {
    const g = await startGame(3)
    await g.claim(g.host, 'k9')
    for (const p of await g.sorted()) await g.reveal(g.host, p)
    await expect(t.call(g.users[1]!, 'zaeh_finish', g.roomId)).rejects.toThrow('not_host')
    await t.call(g.host, 'zaeh_finish', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', rounds_played: 1 })
    await t.call(g.host, 'return_to_lobby', g.roomId)
    await t.call(g.host, 'zaeh_start', g.roomId)
    const snapshot = await g.snap(g.host)
    expect(snapshot.game).toMatchObject({ phase: 'choosing', rounds_played: 0, unicorns: 0 })
    expect(snapshot.history).toEqual([])
    expect(snapshot.played).toEqual(['k9'])
  })

  it('lets the last player leave, which removes the room', async () => {
    const g = await startGame(3)
    await g.claim(g.host)
    for (const user of g.users) await t.call(user, 'leave_room', g.roomId)
    expect(await g.roomRow()).toBeUndefined()
  })
})
