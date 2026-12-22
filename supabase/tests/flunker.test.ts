import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
  // Questions whose answers the tests know.
  await t.db.exec('delete from private.flunker_questions')
  await t.db.query(
    `insert into private.flunker_questions (id, question, answer, variants, decoys, fact, source)
     select i, 'Satz ' || i || ' mit ____.', 'Wombat', array['Wombats'],
            array['Dachs', 'Biber', 'Koala'], 'Fakt ' || i, 'Quelle ' || i
     from generate_series(1, 40) i`,
  )
}, 60_000)

async function startGame(n = 4, rounds?: number) {
  const room = await createRoom(t, n, 'flunker')
  const { users, roomId } = room
  const host = users[0]!
  if (rounds) await t.call(host, 'flunker_set_settings', roomId, rounds)
  await t.call(host, 'flunker_start', roomId)

  const state = async () =>
    (await t.db.query<any>('select * from flunker_games where room_id = $1', [roomId])).rows[0]
  const step = async () => (await state()).step as number
  const snap = (user: string) => t.call(user, 'flunker_snapshot', roomId)
  const write = async (user: string, text: string) =>
    t.call(user, 'flunker_write', roomId, await step(), text)
  const vote = async (user: string, card: number) =>
    t.call(user, 'flunker_vote', roomId, await step(), card)
  const next = async (user = host) => t.call(user, 'flunker_next', roomId, await step())
  const reveal = async (user = host) => {
    const s = await state()
    return t.call(user, 'flunker_reveal', roomId, s.step, s.revealed)
  }
  const revealAll = async () => {
    for (;;) {
      const s = await state()
      if (s.revealed >= s.cards.length) return
      await reveal()
    }
  }
  /** Index of the card with this text. */
  const cardOf = async (text: string) =>
    ((await state()).cards as { text: string }[]).findIndex((c) => c.text === text)
  const scores = async () => (await snap(host)).scores as Record<string, number>
  return { ...room, host, state, step, snap, write, vote, next, reveal, revealAll, cardOf, scores }
}

describe('lobby', () => {
  it('lets only the host choose the rounds, from the allowed ones', async () => {
    const { users, roomId } = await createRoom(t, 3, 'flunker')
    await expect(t.call(users[1]!, 'flunker_set_settings', roomId, 5)).rejects.toThrow('not_host')
    await expect(t.call(users[0]!, 'flunker_set_settings', roomId, 6)).rejects.toThrow(
      'invalid_action',
    )
    await t.call(users[0]!, 'flunker_set_settings', roomId, 12)
    expect((await t.call(users[2]!, 'flunker_lobby', roomId)).rounds).toBe(12)
  })

  it('needs three players and the host to start', async () => {
    const two = await createRoom(t, 2, 'flunker')
    await expect(t.call(two.users[0]!, 'flunker_start', two.roomId)).rejects.toThrow(
      'not_enough_players',
    )
    const three = await createRoom(t, 3, 'flunker')
    await expect(t.call(three.users[1]!, 'flunker_start', three.roomId)).rejects.toThrow(
      'not_host',
    )
  })

  it('keeps the tables and the questions away from the players', async () => {
    const g = await startGame()
    for (const sql of [
      'select * from private.flunker_questions',
      'select * from flunker_games',
      'select * from flunker_fakes',
      'select * from flunker_votes',
    ]) {
      await expect(t.as(g.users[1]!, sql)).rejects.toThrow()
    }
    await expect(t.call(g.users[1]!, 'flunker_next', g.roomId, await g.step())).rejects.toThrow(
      'not_host',
    )
  })
})

describe('typing the fakes', () => {
  it('turns away stale taps, bad texts and fakes too close to the answer', async () => {
    const g = await startGame()
    const [, b] = g.users
    await expect(t.call(b!, 'flunker_write', g.roomId, 999, 'Dachs')).rejects.toThrow('wrong_phase')
    await expect(g.write(b!, '   ')).rejects.toThrow('flunker_invalid_fake')
    await expect(g.write(b!, 'x'.repeat(41))).rejects.toThrow('flunker_invalid_fake')
    await expect(g.write(b!, 'Wombat')).rejects.toThrow('flunker_too_close')
    await expect(g.write(b!, 'der wombat')).rejects.toThrow('flunker_too_close')
    await expect(g.write(b!, 'Wombatt')).rejects.toThrow('flunker_too_close')
    await expect(g.write(b!, 'WOMBATS')).rejects.toThrow('flunker_too_close')
    await g.write(b!, 'Dachs')
  })

  it('lets a fake be changed until the phase ends, and does not leak it', async () => {
    const g = await startGame()
    const [a, b] = g.users
    await g.write(a!, 'Dachs')
    await g.write(a!, 'Biber')
    expect((await g.snap(a!)).own_fake).toBe('Biber')
    expect((await g.snap(b!)).own_fake).toBeNull()
    const snap = await g.snap(b!)
    expect(JSON.stringify(snap)).not.toContain('Wombat')
    expect(snap.game.done_ids).toEqual([a])
  })

  it('moves to the voting once everyone has written, and shuffles the answer in', async () => {
    const g = await startGame(4)
    const fakes = ['Dachs', 'Biber', 'Murmeltier', 'Igel']
    for (const [i, u] of g.users.entries()) await g.write(u, fakes[i]!)
    expect((await g.state()).phase).toBe('voting')
    const snap = await g.snap(g.users[0]!)
    expect(snap.cards).toHaveLength(5)
    // Nothing about the cards is known yet but their text and the own one.
    for (const c of snap.cards) expect(Object.keys(c).sort()).toEqual(['mine', 'text'])
    expect(snap.cards.filter((c: any) => c.mine)).toHaveLength(1)
    expect(snap.cards.map((c: any) => c.text)).toContain('Wombat')
  })

  it('merges equal fakes into one card with two authors', async () => {
    const g = await startGame(4)
    const [a, b, c, d] = g.users
    await g.write(a!, 'Dachs')
    await g.write(b!, 'der dachs')
    await g.write(c!, 'Igel')
    await g.write(d!, 'Biber')
    const cards = (await g.state()).cards as any[]
    expect(cards.filter((x) => x.kind === 'fake')).toHaveLength(3)
    const dachs = cards.find((x) => x.authors.length === 2)
    expect(dachs.authors.map((x: any) => x.id).sort()).toEqual([a, b].sort())
  })

  it('adds made-up fakes up to five cards, never one a player already wrote', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users
    await g.write(a!, 'Dachs')
    await g.write(b!, 'Igel')
    await g.write(c!, 'Fuchs')
    // 3 fakes + answer = 4, so one house card, and not "Dachs".
    const cards = (await g.state()).cards as any[]
    expect(cards).toHaveLength(5)
    const house = cards.filter((x) => x.kind === 'house')
    expect(house).toHaveLength(1)
    expect(house[0].text).not.toBe('Dachs')
  })

  it('lets the host skip those who have not written', async () => {
    const g = await startGame(4)
    await g.write(g.users[1]!, 'Igel')
    await g.next(g.host)
    expect((await g.state()).phase).toBe('voting')
    // Two cards would be too few, so all three made-up ones come in.
    expect((await g.state()).cards).toHaveLength(5)
    await expect(g.next(g.users[1]!)).rejects.toThrow('not_host')
  })
})

describe('voting and scoring', () => {
  async function toVoting(n = 4, rounds?: number) {
    const g = await startGame(n, rounds)
    const fakes = ['Dachs', 'Biber', 'Igel', 'Fuchs', 'Hase', 'Reh']
    for (const [i, u] of g.users.entries()) await g.write(u, fakes[i]!)
    return { ...g, fakes }
  }

  it('does not allow a vote for the own card', async () => {
    const g = await toVoting()
    const own = await g.cardOf('Dachs')
    await expect(g.vote(g.users[0]!, own)).rejects.toThrow('flunker_own_card')
    await expect(g.vote(g.users[1]!, 99)).rejects.toThrow('invalid_action')
    await g.vote(g.users[1]!, own)
  })

  it('shows nothing of the votes before the reveal', async () => {
    const g = await toVoting()
    const real = await g.cardOf('Wombat')
    await g.vote(g.users[0]!, real)
    const snap = await g.snap(g.users[1]!)
    expect(snap.own_vote).toBeNull()
    expect((await g.snap(g.users[0]!)).own_vote).toBe(real)
    expect(JSON.stringify(snap.cards)).not.toContain('"kind"')
    expect(snap.result).toBeNull()
  })

  it('reveals the least voted cards first and the answer last, with the points at the end', async () => {
    const g = await toVoting(4)
    const [a, b, c, d] = g.users
    const real = await g.cardOf('Wombat')
    // a: Dachs, b: Biber, c: Igel, d: Fuchs
    await g.vote(a!, real)
    await g.vote(b!, await g.cardOf('Dachs'))
    await g.vote(c!, await g.cardOf('Dachs'))
    await g.vote(d!, real)
    expect((await g.state()).phase).toBe('reveal')

    const order = (await g.state()).reveal_order as number[]
    expect(order[order.length - 1]).toBe(real)
    const cards = (await g.state()).cards as any[]
    expect(cards[order[order.length - 2]!].text).toBe('Dachs')

    // Cards show one at a time.
    expect((await g.snap(a!)).cards.filter((x: any) => x.shown)).toHaveLength(0)
    await g.reveal()
    const shown = (await g.snap(c!)).cards.filter((x: any) => x.shown)
    expect(shown).toHaveLength(1)
    expect(await g.scores()).toEqual({})

    await g.revealAll()
    const snap = await g.snap(a!)
    expect(snap.result.fact).toMatch(/^Fakt /)
    const sc = await g.scores()
    expect(sc[a!]).toBe(1000 + 1000) // right vote, plus two votes for Dachs
    expect(sc[b!]).toBe(0)
    expect(sc[c!]).toBe(0)
    expect(sc[d!]).toBe(1000)
    expect(snap.stats[a!]).toEqual({ correct: 1, fooled: 2, fell: 0 })
    expect(snap.stats[b!]).toEqual({ correct: 0, fooled: 0, fell: 1 })
    expect(snap.history).toHaveLength(1)
  })

  it('gives both authors of a merged fake the points, and nobody for a made-up one', async () => {
    const g = await startGame(3)
    const [a, b, c] = g.users
    await g.write(a!, 'Dachs')
    await g.write(b!, 'Dachs')
    await g.write(c!, 'Igel')
    const cards = (await g.state()).cards as any[]
    const house = cards.findIndex((x) => x.kind === 'house')
    // c votes for the merged fake, a and b vote for a made-up one.
    await g.vote(c!, await g.cardOf('Dachs'))
    await g.vote(a!, house)
    await g.vote(b!, house)
    await g.revealAll()
    const sc = await g.scores()
    expect(sc[a!]).toBe(500)
    expect(sc[b!]).toBe(500)
    expect(sc[c!] ?? 0).toBe(0)
  })

  it('counts the last two rounds double', async () => {
    const g = await startGame(3, 5)
    const [a, b, c] = g.users
    const play = async () => {
      const text = ['Dachs', 'Biber', 'Igel']
      for (const [i, u] of g.users.entries()) await g.write(u, text[i]!)
      const real = await g.cardOf('Wombat')
      for (const u of [a!, b!, c!]) await g.vote(u, real)
      await g.revealAll()
    }
    await play()
    expect((await g.scores())[a!]).toBe(1000)
    await g.next()
    await play() // round 2
    await g.next()
    await play() // round 3: still single
    expect((await g.scores())[a!]).toBe(3000)
    await g.next()
    expect((await g.state()).double).toBe(true)
    await play() // round 4: double
    expect((await g.scores())[a!]).toBe(5000)
  })

  it('lets the host move on only once every card is shown, and ends after the last round', async () => {
    const g = await startGame(3, 5)
    const [a, b, c] = g.users
    for (let round = 1; round <= 5; round++) {
      for (const [i, u] of g.users.entries()) await g.write(u, ['Dachs', 'Biber', 'Igel'][i]!)
      const real = await g.cardOf('Wombat')
      for (const u of [a!, b!, c!]) await g.vote(u, real)
      await expect(g.next()).rejects.toThrow('wrong_phase')
      await g.reveal()
      await expect(t.call(b!, 'flunker_reveal', g.roomId, await g.step(), 1)).rejects.toThrow(
        'not_host',
      )
      await g.revealAll()
      await g.next()
    }
    expect((await g.state()).phase).toBe('game_over')
    const room = (await t.db.query<any>('select status from rooms where id = $1', [g.roomId]))
      .rows[0]
    expect(room.status).toBe('finished')
  })

  it('ignores a double tap on the reveal', async () => {
    const g = await toVoting(3)
    for (const u of g.users) {
      const own = ((await g.state()).cards as any[]).findIndex(
        (x) => !x.authors.some((au: any) => au.id === u),
      )
      await g.vote(u, own)
    }
    const s = await g.state()
    await t.call(g.host, 'flunker_reveal', g.roomId, s.step, 0)
    await expect(t.call(g.host, 'flunker_reveal', g.roomId, s.step, 0)).rejects.toThrow(
      'wrong_phase',
    )
  })

  it('swaps a bad question for a new one in the same round', async () => {
    const g = await startGame(3)
    await g.write(g.users[1]!, 'Dachs')
    const before = await g.state()
    await t.call(g.host, 'flunker_replace', g.roomId, before.step)
    const after = await g.state()
    expect(after.round_no).toBe(before.round_no)
    expect(after.question_id).not.toBe(before.question_id)
    expect(after.done_ids).toEqual([])
    expect((await g.snap(g.users[1]!)).own_fake).toBeNull()
  })
})

describe('leaving', () => {
  it('ends the game when fewer than three remain', async () => {
    const g = await startGame(3)
    await t.call(g.users[2]!, 'leave_room', g.roomId)
    expect((await g.state()).phase).toBe('game_over')
  })

  it('moves on when the missing one leaves, and keeps their fake', async () => {
    const g = await startGame(4)
    const [, b, c, d] = g.users
    await g.write(g.host, 'Dachs')
    await g.write(b!, 'Biber')
    await g.write(c!, 'Igel')
    await t.call(d!, 'leave_room', g.roomId)
    const s = await g.state()
    expect(s.phase).toBe('voting')
    expect(s.cards.map((x: any) => x.text)).toContain('Igel')
  })

  it('drops the vote of someone who leaves, and moves on when all others have voted', async () => {
    const g = await startGame(4)
    const [a, b, c, d] = g.users
    for (const [i, u] of g.users.entries()) await g.write(u, ['Dachs', 'Biber', 'Igel', 'Fuchs'][i]!)
    const real = await g.cardOf('Wombat')
    await g.vote(a!, real)
    await g.vote(b!, real)
    await g.vote(c!, real)
    await t.call(d!, 'leave_room', g.roomId)
    expect((await g.state()).phase).toBe('reveal')
    await g.revealAll()
    const sc = await g.scores()
    expect(sc[d!]).toBeUndefined()
  })
})
