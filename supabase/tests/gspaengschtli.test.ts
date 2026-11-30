import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

/** The first player's start squares; the second one's are 35 minus these. */
const HOME_A = [25, 26, 27, 28, 31, 32, 33, 34]
const HOME_B = HOME_A.map((square) => 35 - square)
const GOOD_A = [25, 26, 27, 28]
const GOOD_B = GOOD_A.map((square) => 35 - square)

type Placed = [owner: 'a' | 'b', square: number, kind: 'good' | 'bad']

async function startGame() {
  const room = await createRoom(t, 2, 'gspaengschtli')
  const { users, roomId } = room
  const [a, b] = users as [string, string]
  await t.call(a, 'gspaengschtli_start', roomId)

  const snap = (user: string = a) => t.call(user, 'gspaengschtli_snapshot', roomId)
  const state = async () => (await snap()).game
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `gspaengschtli_${fn}`, roomId, (await state()).step, ...args)
  const ready = (user: string, good = user === a ? GOOD_A : GOOD_B) => act(user, 'ready', good)
  const move = (user: string, from: number, to: number) => act(user, 'move', from, to)
  const escape = (user: string, from: number) => act(user, 'escape', from)
  const setTurn = (user: string) =>
    t.db.query(`update public.gspaengschtli_games set turn = $2 where room_id = $1`, [
      roomId,
      user,
    ])
  /** Both ready, and the first player to move. */
  const play = async () => {
    await ready(a)
    await ready(b)
    await setTurn(a)
  }
  /** Replaces the board with a made-up one. */
  const board = async (placed: Placed[]) => {
    await t.db.query(`delete from public.gspaengschtli_pieces where room_id = $1`, [roomId])
    await t.db.query(`delete from public.gspaengschtli_kinds where room_id = $1`, [roomId])
    for (const [i, [who, square, kind]] of placed.entries()) {
      const owner = who === 'a' ? a : b
      await t.db.query(`insert into public.gspaengschtli_pieces values ($1, $2, $3, $4)`, [
        roomId, i + 1, owner, square,
      ])
      await t.db.query(`insert into public.gspaengschtli_kinds values ($1, $2, $3, $4)`, [
        roomId, i + 1, owner, kind === 'good',
      ])
    }
  }
  const tally = (who: 'took_good' | 'took_bad', first: number, second: number) =>
    t.db.query(`update public.gspaengschtli_games set ${who} = $2 where room_id = $1`, [
      roomId,
      [first, second],
    ])
  return { ...room, a, b, snap, state, act, ready, move, escape, setTurn, play, board, tally }
}

describe('start and setup', () => {
  it('needs exactly two players', async () => {
    const one = await createRoom(t, 1, 'gspaengschtli')
    await expect(t.call(one.users[0]!, 'gspaengschtli_start', one.roomId)).rejects.toThrow(
      'not_enough_players',
    )
    const two = await createRoom(t, 2, 'gspaengschtli')
    await expect(t.call(randomUUID(), 'join_room', two.code, 'Dritte')).rejects.toThrow('room_full')
    await expect(t.call(two.users[1]!, 'gspaengschtli_start', two.roomId)).rejects.toThrow(
      'not_host',
    )
  })

  it('puts 8 ghosts of each player on the middle of their back rows', async () => {
    const g = await startGame()
    const { pieces, kinds } = await g.snap()
    const squares = (user: string) =>
      pieces.filter((p: any) => p.owner === user).map((p: any) => p.square).sort()
    expect(squares(g.a)).toEqual([...HOME_A].sort())
    expect(squares(g.b)).toEqual([...HOME_B].sort())
    expect(kinds).toEqual({})
    expect(await g.state()).toMatchObject({ phase: 'setup', turn: null, ready: [false, false] })
  })

  it('wants exactly 4 different own start squares', async () => {
    const g = await startGame()
    for (const good of [
      [25, 26, 27],
      [25, 26, 27, 28, 31],
      [25, 25, 26, 27],
      [25, 26, 27, 7],
      [25, 26, 27, 0],
      [25, 26, 27, null],
    ]) {
      await expect(g.ready(g.a, good as number[])).rejects.toThrow('invalid_action')
    }
    await g.ready(g.a, [31, 26, 33, 28])
    const { kinds, pieces } = await g.snap(g.a)
    const good = pieces
      .filter((p: any) => kinds[p.piece_id] === 'good')
      .map((p: any) => p.square)
      .sort()
    expect(good).toEqual([26, 28, 31, 33])
    expect(Object.keys(kinds)).toHaveLength(8)
  })

  it('lets a player change the setup until both are ready', async () => {
    const g = await startGame()
    await expect(g.act(g.a, 'unready')).rejects.toThrow('wrong_phase')
    await g.ready(g.a)
    await expect(g.ready(g.a)).rejects.toThrow('wrong_phase')
    await g.act(g.a, 'unready')
    expect((await g.snap(g.a)).kinds).toEqual({})
    await g.ready(g.b)
    await g.ready(g.a, [31, 32, 33, 34])
    expect((await g.state()).phase).toBe('play')
    await expect(g.act(g.a, 'unready')).rejects.toThrow('wrong_phase')
  })

  it("doesn't void the other one's tap when one gets ready", async () => {
    const g = await startGame()
    const { step } = await g.state()
    await g.ready(g.a)
    await t.call(g.b, 'gspaengschtli_ready', g.roomId, step, GOOD_B)
    expect((await g.state()).phase).toBe('play')
  })

  it('draws who starts', async () => {
    const starters = new Set<string>()
    for (let i = 0; i < 40 && starters.size < 2; i++) {
      const g = await startGame()
      await g.ready(g.a)
      await g.ready(g.b)
      const { turn } = await g.state()
      starters.add(turn === g.a ? 'a' : 'b')
    }
    expect([...starters].sort()).toEqual(['a', 'b'])
  })

  it('allows no move before both are ready', async () => {
    const g = await startGame()
    await g.ready(g.a)
    await expect(g.move(g.a, 25, 19)).rejects.toThrow('wrong_phase')
  })
})

describe('secrecy', () => {
  it('shows each player only their own kinds while the game runs', async () => {
    const g = await startGame()
    await g.play()
    for (const user of [g.a, g.b]) {
      const { pieces, kinds } = await g.snap(user)
      const own = pieces.filter((p: any) => p.owner === user).map((p: any) => String(p.piece_id))
      expect(Object.keys(kinds).sort()).toEqual(own.sort())
      const rows = await t.as(
        user,
        'select distinct owner from public.gspaengschtli_kinds where room_id = $1',
        [g.roomId],
      )
      expect(rows).toEqual([{ owner: user }])
    }
  })

  it('shows nothing to outsiders', async () => {
    const g = await startGame()
    await g.play()
    const stranger = randomUUID()
    expect(await g.snap(stranger)).toBeFalsy()
    for (const table of ['games', 'pieces', 'kinds']) {
      expect(await t.as(stranger, `select * from public.gspaengschtli_${table}`)).toEqual([])
    }
    await expect(t.call(stranger, 'gspaengschtli_move', g.roomId, 0, 1, 2)).rejects.toThrow(
      'not_in_room',
    )
  })

  it('lets no client change a table', async () => {
    const g = await startGame()
    await expect(
      t.as(g.a, 'update public.gspaengschtli_kinds set good = true where room_id = $1', [g.roomId]),
    ).rejects.toThrow('permission denied')
  })

  it('shows every kind once the game is over', async () => {
    const g = await startGame()
    await g.play()
    await t.call(g.b, 'leave_room', g.roomId)
    expect(Object.keys((await g.snap(g.a)).kinds)).toHaveLength(16)
  })
})

describe('moving', () => {
  it('goes one square, forwards, backwards or sideways', async () => {
    const g = await startGame()
    await g.play()
    await g.board([['a', 14, 'good'], ['b', 3, 'bad']])
    for (const to of [14, 7, 9, 19, 21, 2, 26, 13 - 6, -1, 36]) {
      await expect(g.move(g.a, 14, to)).rejects.toThrow('invalid_action')
    }
    await g.move(g.a, 14, 8)
    expect((await g.snap()).game.last_move).toEqual({
      by: g.a, from: 14, to: 8, captured: null,
    })
    expect(await g.state()).toMatchObject({ turn: g.b })
  })

  it("doesn't wrap around the edges", async () => {
    const g = await startGame()
    await g.play()
    await g.board([['a', 11, 'good'], ['b', 30, 'bad']])
    await expect(g.move(g.a, 11, 12)).rejects.toThrow('invalid_action')
    await g.move(g.a, 11, 10)
  })

  it('needs your turn, your ghost and a square without another one of yours', async () => {
    const g = await startGame()
    await g.play()
    await expect(g.move(g.b, 7, 13)).rejects.toThrow('wrong_role')
    await expect(g.move(g.a, 7, 13)).rejects.toThrow('invalid_action')
    await expect(g.move(g.a, 19, 13)).rejects.toThrow('invalid_action')
    await expect(g.move(g.a, 25, 26)).rejects.toThrow('invalid_action')
    await expect(g.move(g.a, 25, null as unknown as number)).rejects.toThrow('invalid_action')
  })

  it('ignores a stale tap', async () => {
    const g = await startGame()
    await g.play()
    const { step } = await g.state()
    await g.move(g.a, 25, 19)
    await expect(t.call(g.a, 'gspaengschtli_move', g.roomId, step, 26, 20)).rejects.toThrow(
      'wrong_phase',
    )
  })

  it('captures, and tells both what it was', async () => {
    const g = await startGame()
    await g.play()
    await g.board([
      ['a', 14, 'good'], ['b', 8, 'bad'], ['b', 2, 'good'], ['a', 33, 'bad'],
    ])
    await g.move(g.a, 14, 8)
    for (const user of [g.a, g.b]) {
      const { game, pieces } = await g.snap(user)
      expect(game).toMatchObject({ took_good: [0, 0], took_bad: [1, 0] })
      expect(game.last_move.captured).toBe('bad')
      expect(pieces).toHaveLength(3)
    }
    await g.move(g.b, 2, 8)
    expect(await g.state()).toMatchObject({ took_good: [0, 1], took_bad: [1, 0], phase: 'play' })
  })
})

describe('winning', () => {
  it('goes to whoever captures the 4th good ghost', async () => {
    const g = await startGame()
    await g.play()
    await g.board([['a', 14, 'bad'], ['b', 8, 'good'], ['b', 2, 'bad']])
    await g.tally('took_good', 3, 0)
    await g.move(g.a, 14, 8)
    expect(await g.state()).toMatchObject({
      phase: 'game_over', turn: null, outcome: { winner: g.a, reason: 'good_captured' },
    })
  })

  it('goes to the other one when someone captures their 4th bad ghost', async () => {
    const g = await startGame()
    await g.play()
    await g.board([['a', 14, 'good'], ['b', 8, 'bad'], ['b', 2, 'good']])
    await g.tally('took_bad', 3, 0)
    await g.move(g.a, 14, 8)
    expect((await g.state()).outcome).toEqual({ winner: g.b, reason: 'bad_captured' })
  })

  it('lets a good ghost out through a far corner, as a move of its own', async () => {
    for (const exit of [0, 5]) {
      const g = await startGame()
      await g.play()
      const before = exit === 0 ? 6 : 11
      await g.board([['a', before, 'good'], ['b', 20, 'bad']])
      await expect(g.escape(g.a, before)).rejects.toThrow('invalid_action')
      await g.move(g.a, before, exit)
      // Reaching the corner doesn't win yet.
      expect((await g.state()).phase).toBe('play')
      await expect(g.escape(g.a, exit)).rejects.toThrow('wrong_role')
      await g.move(g.b, 20, 21)
      await g.escape(g.a, exit)
      const { game, pieces } = await g.snap()
      expect(game.outcome).toEqual({ winner: g.a, reason: 'escaped' })
      expect(game.last_move).toEqual({ by: g.a, from: exit, to: null, captured: null })
      expect(pieces).toHaveLength(1)
    }
  })

  it("gives the second player the corners on the first player's side", async () => {
    const g = await startGame()
    await g.play()
    await g.board([['b', 30, 'good'], ['b', 5, 'good'], ['a', 20, 'bad']])
    await g.setTurn(g.b)
    await expect(g.escape(g.b, 5)).rejects.toThrow('invalid_action')
    await g.escape(g.b, 30)
    expect((await g.state()).outcome).toEqual({ winner: g.b, reason: 'escaped' })
  })

  it("doesn't let a bad ghost out, or one of the other player", async () => {
    const g = await startGame()
    await g.play()
    await g.board([['a', 0, 'bad'], ['b', 5, 'good']])
    await expect(g.escape(g.a, 0)).rejects.toThrow('invalid_action')
    await expect(g.escape(g.a, 5)).rejects.toThrow('invalid_action')
  })
})

describe('draws', () => {
  it('needs the other one to accept', async () => {
    const g = await startGame()
    await g.play()
    await expect(g.act(g.a, 'accept_draw')).rejects.toThrow('wrong_phase')
    await g.act(g.a, 'offer_draw')
    await g.act(g.a, 'offer_draw')
    await expect(g.act(g.a, 'accept_draw')).rejects.toThrow('wrong_phase')
    expect(await g.state()).toMatchObject({ phase: 'play', draw_offer: g.a })
    await g.act(g.b, 'accept_draw')
    expect((await g.state()).outcome).toEqual({ winner: null, reason: 'draw' })
  })

  it('counts a second offer as accepting', async () => {
    const g = await startGame()
    await g.play()
    await g.act(g.a, 'offer_draw')
    await g.act(g.b, 'offer_draw')
    expect((await g.state()).outcome).toEqual({ winner: null, reason: 'draw' })
  })

  it('can be declined or taken back', async () => {
    const g = await startGame()
    await g.play()
    for (const clearer of [g.b, g.a]) {
      await g.act(g.a, 'offer_draw')
      await g.act(clearer, 'clear_draw')
      expect(await g.state()).toMatchObject({ phase: 'play', draw_offer: null })
    }
  })

  it('stays open when the one who offered moves, and lapses when the other does', async () => {
    const g = await startGame()
    await g.play()
    await g.act(g.a, 'offer_draw')
    await g.move(g.a, 25, 19)
    expect((await g.state()).draw_offer).toBe(g.a)
    await g.move(g.b, 7, 13)
    expect((await g.state()).draw_offer).toBeNull()
  })

  it("doesn't void the other one's move", async () => {
    const g = await startGame()
    await g.play()
    const { step } = await g.state()
    await g.act(g.b, 'offer_draw')
    await t.call(g.a, 'gspaengschtli_move', g.roomId, step, 25, 19)
  })
})

describe('leaving and playing again', () => {
  it('ends the game without a winner when a player leaves, also during the setup', async () => {
    for (const playing of [false, true]) {
      const g = await startGame()
      if (playing) await g.play()
      await t.call(g.b, 'leave_room', g.roomId)
      expect(await g.state()).toMatchObject({
        phase: 'game_over', outcome: { winner: null, reason: 'left' },
      })
      await expect(t.call(g.a, 'gspaengschtli_start', g.roomId)).rejects.toThrow(
        'not_enough_players',
      )
    }
  })

  it('starts again with a new setup', async () => {
    const g = await startGame()
    await expect(t.call(g.a, 'gspaengschtli_start', g.roomId)).rejects.toThrow('wrong_phase')
    await g.play()
    await g.move(g.a, 25, 19)
    await g.act(g.a, 'offer_draw')
    await g.act(g.b, 'accept_draw')
    const before = await g.state()
    await t.call(g.a, 'gspaengschtli_start', g.roomId)
    const after = await g.snap()
    expect(after.game).toMatchObject({
      phase: 'setup', ready: [false, false], last_move: null, draw_offer: null,
      outcome: null, took_good: [0, 0], took_bad: [0, 0],
    })
    expect(after.game.step).toBeGreaterThan(before.step)
    expect(after.kinds).toEqual({})
    expect(after.pieces).toHaveLength(16)
  })
})
