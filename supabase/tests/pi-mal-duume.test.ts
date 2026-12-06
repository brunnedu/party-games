import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

const ANSWER = 100

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
  // Questions whose answers the tests know.
  await t.db.exec('delete from private.pimal_questions')
  await t.db.query(
    `insert into private.pimal_questions (id, question, unit, answer, note, source)
     select i, 'Frage ' || i, 'Stück', $1, 'Hinweis', 'https://example.org/' || i
     from generate_series(1, 40) i`,
    [ANSWER],
  )
}, 60_000)

async function startGame(n = 4, questions?: number) {
  const room = await createRoom(t, n, 'pi-mal-duume')
  const { users, roomId } = room
  const host = users[0]!
  if (questions) await t.call(host, 'pimal_set_settings', roomId, questions)
  await t.call(host, 'pimal_start', roomId)

  const state = async () =>
    (await t.db.query<any>('select * from pimal_games where room_id = $1', [roomId])).rows[0]
  const step = async () => (await state()).step as number
  const snap = (user: string) => t.call(user, 'pimal_snapshot', roomId)
  const guess = async (user: string, value: number | string) =>
    t.call(user, 'pimal_guess', roomId, await step(), value)
  /** Everyone guesses, in the order of the users. */
  const guessAll = async (values: number[], players = users) => {
    for (const [i, value] of values.entries()) await guess(players[i]!, value)
  }
  const bet = async (
    user: string,
    first: number | null,
    second: number | null,
    extra1 = 0,
    extra2 = 0,
  ) => t.call(user, 'pimal_bet', roomId, await step(), first, extra1, second, extra2)
  const lock = async (user: string) => t.call(user, 'pimal_lock', roomId, await step())
  /** Both chips on one slot each, then "Fertig". */
  const betAndLock = async (user: string, first: number, second = first, e1 = 0, e2 = 0) => {
    await bet(user, first, second, e1, e2)
    await lock(user)
  }
  const act = async (user: string, fn: 'force' | 'replace' | 'next') =>
    t.call(user, `pimal_${fn}`, roomId, await step())
  const scores = async () => (await snap(host)).scores as Record<string, number>
  const setScore = (user: string, score: number) =>
    t.db.query(
      `insert into pimal_scores (room_id, player_id, score) values ($1, $2, $3)
       on conflict (room_id, player_id) do update set score = excluded.score`,
      [roomId, user, score],
    )
  const roomRow = async () =>
    (await t.db.query<any>('select * from rooms where id = $1', [roomId])).rows[0]
  const goOffline = (user: string) =>
    t.db.query(
      `update private.heartbeats set last_seen = now() - interval '2 minutes'
       where room_id = $1 and user_id = $2`,
      [roomId, user],
    )
  return {
    ...room,
    host,
    state,
    step,
    snap,
    guess,
    guessAll,
    bet,
    lock,
    betAndLock,
    act,
    scores,
    setScore,
    roomRow,
    goOffline,
  }
}

const oddsOf = (slots: { odds: number }[]) => slots.map((s) => s.odds)

describe('lobby', () => {
  it('lets only the host choose the number of questions', async () => {
    const { users, roomId } = await createRoom(t, 3, 'pi-mal-duume')
    const lobby = () => t.call(users[1]!, 'pimal_lobby', roomId)
    expect(await lobby()).toEqual({ questions: 7 })
    await expect(t.call(users[1]!, 'pimal_set_settings', roomId, 5)).rejects.toThrow('not_host')
    await expect(t.call(users[0]!, 'pimal_set_settings', roomId, 6)).rejects.toThrow(
      'invalid_action',
    )
    await t.call(users[0]!, 'pimal_set_settings', roomId, 10)
    expect(await lobby()).toEqual({ questions: 10 })
    expect(await t.call(randomUUID(), 'pimal_lobby', roomId)).toBeNull()
  })

  it('needs 3 players', async () => {
    const two = await createRoom(t, 2, 'pi-mal-duume')
    await expect(t.call(two.users[0]!, 'pimal_start', two.roomId)).rejects.toThrow(
      'not_enough_players',
    )
  })
})

describe('guessing', () => {
  it('keeps guesses and the answer secret until the board is open', async () => {
    const g = await startGame(3)
    const [a, b] = g.users as [string, string]
    await g.guess(a, 40)
    await g.guess(b, 60)
    const seen = await g.snap(b)
    expect(seen.own_guess).toBe(60)
    expect(seen.game.slots).toEqual([])
    expect(seen.game.result).toBeNull()
    expect(seen.game.done_ids).toEqual([a, b])
    expect(JSON.stringify(seen)).not.toContain('example.org')
    expect(await t.as(b, 'select value from pimal_guesses')).toHaveLength(1)
    await expect(t.as(b, 'select * from private.pimal_questions')).rejects.toThrow()
    await expect(t.as(b, 'update pimal_games set step = 0')).rejects.toThrow()
    await expect(t.as(b, 'insert into pimal_scores values ($1, $2, 99)', [g.roomId, b]))
      .rejects.toThrow()
  })

  it('allows changes until the last guess is in', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.guess(a, 40)
    await g.guess(a, 45)
    await g.guess(b, 60)
    expect((await g.state()).phase).toBe('guessing')
    const stale = await g.step()
    await g.guess(c, 70)
    expect((await g.state()).phase).toBe('betting')
    expect((await g.state()).slots.map((s: any) => s.value)).toEqual([45, 60, 70])
    await expect(t.call(a, 'pimal_guess', g.roomId, stale, 1)).rejects.toThrow('wrong_phase')
  })

  it('takes only sensible numbers', async () => {
    const g = await startGame(3)
    for (const bad of [-1, 'NaN', 'Infinity', '1000000000000001', '0.0000001', null]) {
      await expect(g.guess(g.host, bad as any)).rejects.toThrow('pimal_invalid_guess')
    }
    await g.guess(g.host, 0)
    await g.guess(g.host, '3.5')
    expect((await g.snap(g.host)).own_guess).toBe(3.5)
  })
})

describe('the betting board', () => {
  const cases: [number, number[]][] = [
    [3, [3, 2, 3]],
    [4, [3, 2, 2, 3]],
    [5, [4, 3, 2, 3, 4]],
    [6, [4, 3, 2, 2, 3, 4]],
    [7, [5, 4, 3, 2, 3, 4, 5]],
    [8, [5, 4, 3, 2, 2, 3, 4, 5]],
    [9, [5, 5, 4, 3, 2, 3, 4, 5, 5]],
    [10, [5, 5, 4, 3, 2, 2, 3, 4, 5, 5]],
  ]
  it.each(cases)('pays %i different guesses from the middle outwards', async (n, odds) => {
    const g = await startGame(n)
    // Not in rising order, so that sorting shows.
    await g.guessAll(Array.from({ length: n }, (_, i) => (n - i) * 10))
    const { slots } = await g.state()
    expect(slots.map((s: any) => s.value)).toEqual(
      Array.from({ length: n }, (_, i) => (i + 1) * 10),
    )
    expect(oddsOf(slots)).toEqual(odds)
  })

  it('puts equal guesses in one place, with all their authors', async () => {
    const g = await startGame(4)
    await g.guessAll([50, 50.0, 50, 80])
    const { slots } = await g.state()
    expect(oddsOf(slots)).toEqual([2, 2])
    expect(slots[0].authors.map((a: any) => a.id)).toEqual(g.users.slice(0, 3))
    expect(slots[0].authors[0].name).toBe('Spieler 1')
  })
})

describe('betting', () => {
  it('keeps bets secret until the result and locks them on "Fertig"', async () => {
    const g = await startGame(3)
    const [a, b] = g.users as [string, string]
    await g.guessAll([10, 20, 30])
    await expect(g.lock(a)).rejects.toThrow('pimal_place_both')
    await g.bet(a, 1, null)
    await expect(g.lock(a)).rejects.toThrow('pimal_place_both')
    expect((await g.snap(a)).bets).toEqual([
      { player_id: a, chip: 1, slot: 1, extra: 0 },
    ])
    // Others see nothing, not even from a locked player.
    expect((await g.snap(b)).bets).toEqual([])
    await g.bet(a, 0, 3)
    await g.lock(a)
    expect((await g.snap(b)).bets).toEqual([])
    await expect(g.bet(a, 1, 1)).rejects.toThrow('pimal_bets_locked')
    expect((await g.state()).phase).toBe('betting')
    await g.betAndLock(b, 2)
    await g.betAndLock(g.users[2]!, 3)
    // After the result, everyone sees all chips.
    expect((await g.state()).phase).toBe('result')
    expect((await g.snap(b)).bets).toHaveLength(6)
  })

  it('allows only places on the board and points one has', async () => {
    const g = await startGame(3)
    await g.guessAll([10, 20, 30])
    await expect(g.bet(g.host, 4, 1)).rejects.toThrow('invalid_action')
    await expect(g.bet(g.host, -1, 1)).rejects.toThrow('invalid_action')
    await expect(g.bet(g.host, 1, 1, -1)).rejects.toThrow('invalid_action')
    await expect(g.bet(g.host, 1, 1, 1)).rejects.toThrow('pimal_not_enough_points')
    await g.setScore(g.host, 10)
    await expect(g.bet(g.host, 1, 2, 6, 5)).rejects.toThrow('pimal_not_enough_points')
    await g.bet(g.host, 1, 2, 6, 4)
  })
})

describe('payouts', () => {
  it('pays the closest guess that isn’t too high, and its author', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.setScore(a, 10)
    await g.setScore(c, 10)
    // The answer is 100: 90 wins, in the middle, at 2 to 1.
    await g.guessAll([90, 50, 101])
    // a: a chip plus 4 points on the winner, a plain chip elsewhere.
    await g.betAndLock(a, 2, 1, 4, 0)
    await g.betAndLock(b, 2, 2)
    // c: loses 7 points.
    await g.betAndLock(c, 3, 1, 7, 0)
    const { result, phase } = await g.state()
    expect(phase).toBe('result')
    expect(result.winner).toBe(2)
    expect(result.answer).toBe(ANSWER)
    expect(result.source).toContain('example.org')
    expect(await g.scores()).toEqual({ [a]: 10 + 4 + 10, [b]: 4, [c]: 3 })
    expect(result.gains[a]).toEqual({ bonus: 4, bets: 10 })
    expect(result.gains[c]).toEqual({ bonus: 0, bets: -7 })
  })

  it('counts an exact guess, and pays every author of it', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.guessAll([100, 100, 120])
    for (const user of g.users) await g.betAndLock(user, 2)
    expect((await g.state()).result.winner).toBe(1)
    expect(await g.scores()).toEqual({ [a]: 4, [b]: 4, [c]: 0 })
  })

  it('pays 6 to 1 when all guesses are too high, without a bonus', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users as [string, string, string]
    await g.guessAll([101, 200, 300])
    await g.betAndLock(a, 0)
    await g.betAndLock(b, 0, 1)
    await g.betAndLock(c, 1)
    expect((await g.state()).result.winner).toBe(0)
    expect(await g.scores()).toEqual({ [a]: 12, [b]: 6, [c]: 0 })
  })
})

async function playQuestion(g: Awaited<ReturnType<typeof startGame>>) {
  await g.guessAll(g.users.map((_, i) => 90 + i))
  for (const user of g.users) await g.betAndLock(user, 1)
}

describe('moving on', () => {
  it('plays the chosen number of questions without repeating one', async () => {
    const g = await startGame(3, 5)
    const seen: string[] = []
    for (let i = 1; i <= 5; i++) {
      seen.push((await g.state()).question)
      await playQuestion(g)
      await expect(g.act(g.users[1]!, 'next')).rejects.toThrow('not_host')
      await g.act(g.host, 'next')
    }
    expect(new Set(seen).size).toBe(5)
    expect((await g.state()).phase).toBe('game_over')
    expect((await g.roomRow()).status).toBe('finished')
    expect((await g.snap(g.host)).history).toHaveLength(5)

    // A rematch starts over, and still avoids the questions already seen.
    await t.call(g.host, 'return_to_lobby', g.roomId)
    await t.call(g.host, 'pimal_start', g.roomId)
    expect(seen).not.toContain((await g.state()).question)
    expect(await g.scores()).toEqual({})
    expect((await g.snap(g.host)).history).toEqual([])
  })

  it('starts the questions over when a room has seen them all', async () => {
    const g = await startGame(3, 10)
    for (let i = 0; i < 45; i++) await g.act(g.host, 'replace')
    expect((await g.state()).phase).toBe('guessing')
  })

  it('lets the host swap a question before the result', async () => {
    const g = await startGame(3)
    const first = (await g.state()).question
    await g.guessAll([1, 2, 3])
    await g.bet(g.host, 1, 1)
    await expect(g.act(g.users[1]!, 'replace')).rejects.toThrow('not_host')
    await g.act(g.host, 'replace')
    const state = await g.state()
    expect(state).toMatchObject({ phase: 'guessing', questions_done: 0, slots: [], done_ids: [] })
    expect(state.question).not.toBe(first)
    expect((await g.snap(g.host)).bets).toEqual([])
    expect((await g.snap(g.host)).own_guess).toBeNull()
  })

  it('takes back the points of a cancelled result, also the last one', async () => {
    const g = await startGame(3, 5)
    for (let i = 1; i < 5; i++) {
      await playQuestion(g)
      await g.act(g.host, 'next')
    }
    const before = await g.scores()
    await g.guessAll([90, 91, 92])
    await g.betAndLock(g.users[0]!, 3, 3, before[g.users[0]!]!)
    await g.betAndLock(g.users[1]!, 1, 1, before[g.users[1]!]!)
    await g.betAndLock(g.users[2]!, 3)
    expect(await g.scores()).not.toEqual(before)
    await g.act(g.host, 'replace')
    expect(await g.scores()).toEqual(before)
    expect(await g.state()).toMatchObject({ phase: 'guessing', questions_done: 4 })
    expect((await g.snap(g.host)).history).toHaveLength(4)
  })
})

describe('offline players', () => {
  it('lets the host go on only once the missing ones are offline', async () => {
    const g = await startGame(4)
    const [a, b, c, d] = g.users as [string, string, string, string]
    await expect(g.act(a, 'force')).rejects.toThrow('players_still_here')
    await g.guess(a, 90)
    await g.guess(b, 80)
    await g.guess(c, 70)
    await expect(g.act(a, 'force')).rejects.toThrow('players_still_here')
    await g.goOffline(d)
    await expect(g.act(b, 'force')).rejects.toThrow('not_host')
    await g.act(a, 'force')
    expect((await g.state()).slots).toHaveLength(3)

    await g.betAndLock(a, 3)
    await g.betAndLock(b, 3)
    // c placed bets but never finished, so they don't count.
    await g.bet(c, 3, 3)
    await g.goOffline(c)
    await g.act(a, 'force')
    // 90 wins at 3 to 1: two chips make 6, plus a's bonus of twice the odds.
    expect(await g.scores()).toEqual({ [a]: 6 + 6, [b]: 6 })
  })

  it('needs a guess to go on', async () => {
    const g = await startGame(3)
    for (const user of g.users.slice(1)) await g.goOffline(user)
    // The host hasn't guessed but is here.
    await expect(g.act(g.host, 'force')).rejects.toThrow('players_still_here')
    await g.goOffline(g.host)
    await expect(g.act(g.host, 'force')).rejects.toThrow('no_guesses_yet')
  })
})

describe('joining and leaving', () => {
  it('lets people join between questions only, with no points', async () => {
    const g = await startGame(3)
    const late = randomUUID()
    await expect(t.call(late, 'join_room', g.code, 'Neu')).rejects.toThrow('game_running')
    await playQuestion(g)
    await t.call(late, 'join_room', g.code, 'Neu')
    await g.act(g.host, 'next')
    await g.guessAll([1, 2, 3])
    expect((await g.state()).phase).toBe('guessing')
    await g.guess(late, 4)
    expect((await g.state()).phase).toBe('betting')
    await expect(g.bet(late, 1, 1, 1)).rejects.toThrow('pimal_not_enough_points')
  })

  it('moves on when the only missing player leaves', async () => {
    const g = await startGame(4)
    await g.guessAll([1, 2, 3])
    await t.call(g.users[3]!, 'leave_room', g.roomId)
    expect((await g.state()).phase).toBe('betting')
  })

  it('keeps a leaver’s guess on the board, without bonus or bets', async () => {
    const g = await startGame(4)
    const [a, b, c, d] = g.users as [string, string, string, string]
    await g.guessAll([1, 2, 3, 99])
    await g.bet(d, 4, 4)
    await g.betAndLock(a, 4)
    await g.betAndLock(b, 1)
    await t.call(d, 'leave_room', g.roomId)
    expect((await g.state()).slots).toHaveLength(4)
    expect((await g.snap(a)).bets.every((x: any) => x.player_id !== d)).toBe(true)
    await g.betAndLock(c, 1)
    expect((await g.state()).result.winner).toBe(4)
    expect(await g.scores()).toEqual({ [a]: 6, [b]: 0, [c]: 0 })
  })

  it('ends below 3 players, and the open question doesn’t count', async () => {
    const g = await startGame(3)
    await g.guess(g.host, 5)
    await t.call(g.users[2]!, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', questions_done: 0 })
    expect((await g.roomRow()).status).toBe('finished')
  })
})
