import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

const deck = (letter: string, n = 12) => Array.from({ length: n }, (_, i) => `${letter}${i + 1}`)

async function startGame() {
  const room = await createRoom(t, 2, 'tueefgang')
  const { users, roomId } = room
  const [host, guest] = users as [string, string]
  await t.call(host, 'tueefgang_start', roomId, deck('s'), deck('t'), deck('f'))

  const snap = (user: string = host) => t.call(user, 'tueefgang_snapshot', roomId)
  const state = async () => (await snap()).game
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `tueefgang_${fn}`, roomId, (await state()).step, ...args)
  const other = (user: string) => (user === host ? guest : host)
  const next = (user: string = host) => act(user, 'next')
  /** The asker picks the first question, then one of them taps "Weiter". */
  const turn = async () => {
    const { options, game } = await snap()
    await act(game.asker, 'pick', options[0])
    await next()
  }
  return { ...room, host, guest, snap, state, act, other, next, turn }
}

describe('start', () => {
  it('needs two players, the host and three decks of the right questions', async () => {
    const one = await createRoom(t, 1, 'tueefgang')
    await expect(
      t.call(one.users[0]!, 'tueefgang_start', one.roomId, deck('s'), deck('t'), deck('f')),
    ).rejects.toThrow('not_enough_players')

    const two = await createRoom(t, 2, 'tueefgang')
    const start = (user: string, light: unknown, mid: unknown = deck('t')) =>
      t.call(user, 'tueefgang_start', two.roomId, light, mid, deck('f'))
    await expect(start(two.users[1]!, deck('s'))).rejects.toThrow('not_host')
    for (const bad of [deck('s', 9), deck('t'), [...deck('s'), 's1'], [...deck('s'), null], null]) {
      await expect(start(two.users[0]!, bad)).rejects.toThrow('invalid_action')
    }
  })

  it('offers the asker two light questions', async () => {
    const g = await startGame()
    const { game, options } = await g.snap()
    expect(game).toMatchObject({ phase: 'pick', level: 1, turn: 1, question: null })
    expect([g.host, g.guest]).toContain(game.asker)
    expect(options).toEqual(['s1', 's2'])
    expect(game).not.toHaveProperty('deck_1')
    expect(await g.snap(randomUUID())).toBeNull()
  })
})

describe('a turn', () => {
  it('lets only the asker pick, one of the two on offer', async () => {
    const g = await startGame()
    const { asker } = await g.state()
    await expect(g.act(g.other(asker), 'pick', 's1')).rejects.toThrow('wrong_role')
    await expect(g.act(asker, 'pick', 's3')).rejects.toThrow('invalid_action')
    await g.act(asker, 'pick', 's2')
    expect(await g.state()).toMatchObject({ phase: 'talk', question: 's2' })
  })

  it('lets either swap, before or after picking', async () => {
    const g = await startGame()
    const { asker } = await g.state()
    await g.act(g.other(asker), 'swap')
    expect((await g.snap()).options).toEqual(['s3', 's4'])
    await g.act(asker, 'pick', 's3')
    await g.act(g.other(asker), 'swap')
    expect(await g.snap()).toMatchObject({
      options: ['s5', 's6'],
      game: { phase: 'pick', question: null, turn: 1, asker },
    })
  })

  it('starts the deck over when it runs out', async () => {
    const g = await startGame()
    for (let i = 0; i < 6; i++) await g.act(g.host, 'swap')
    expect((await g.snap()).options).toEqual(['s1', 's2'])
  })

  it('moves on with one tap, and the other one asks next', async () => {
    const g = await startGame()
    const { asker, step } = await g.state()
    await g.turn()
    expect(await g.state()).toMatchObject({ phase: 'pick', turn: 2, asker: g.other(asker) })
    expect((await g.snap()).options).toEqual(['s3', 's4'])
    await expect(t.call(g.host, 'tueefgang_swap', g.roomId, step)).rejects.toThrow('wrong_phase')
    expect(await t.call(g.host, 'tueefgang_lobby', g.roomId)).toEqual({ played: ['s1'] })
  })
})

describe('the depths', () => {
  it('goes through 15 questions, two pauses and the minute at the end', async () => {
    const g = await startGame()
    for (const [level, letter] of ['s', 't', 'f'].entries()) {
      expect(await g.state()).toMatchObject({ phase: 'pick', level: level + 1, turn: 1 })
      expect((await g.snap()).options).toEqual([`${letter}1`, `${letter}2`])
      for (let i = 0; i < 5; i++) await g.turn()
      expect((await g.state()).phase).toBe(level < 2 ? 'pause' : 'gaze')
      await g.next(g.guest)
    }
    expect(await g.state()).toMatchObject({ phase: 'game_over', left_early: false })
    await t.call(g.host, 'tueefgang_start', g.roomId, deck('s'), deck('t'), deck('f'))
    expect(await g.state()).toMatchObject({ phase: 'pick', level: 1, turn: 1 })
  })

  it('ends when someone leaves', async () => {
    const g = await startGame()
    await t.call(g.guest, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', left_early: true })
  })
})
