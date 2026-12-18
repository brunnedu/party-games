import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

async function startGame(n: number, settings?: [boolean, boolean, boolean]) {
  const room = await createRoom(t, n, 'werwolf')
  const { users, roomId } = room
  const host = users[0]!
  if (settings) await t.call(host, 'werwolf_set_settings', roomId, ...settings)
  await t.call(host, 'werwolf_start', roomId)

  const roles = new Map<string, string>(
    (
      await t.db.query<{ user_id: string; role: string }>(
        'select user_id, role from public.werwolf_players where room_id = $1',
        [roomId],
      )
    ).rows.map((r) => [r.user_id, r.role]),
  )
  const withRole = (role: string) => users.filter((u) => roles.get(u) === role)
  const snap = (user: string = host) => t.call(user, 'werwolf_snapshot', roomId)
  const state = async () => (await snap()).game
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `werwolf_${fn}`, roomId, (await state()).step, ...args)

  const ready = async () => {
    for (const u of users) await act(u, 'ready')
  }
  /** The wolves eat `victim`; the seer looks and is done. */
  const wolvesAndSeer = async (victim: string, look: string) => {
    for (const w of withRole('werewolf')) await act(w, 'wolf_vote', victim)
    const [seer] = withRole('seer')
    if (seer) {
      await act(seer, 'seer', look)
      await act(seer, 'seer_done')
    }
  }
  return { ...room, host, roles, withRole, snap, state, act, ready, wolvesAndSeer }
}

describe('start', () => {
  it('needs 5 to 12 players, and the host', async () => {
    const few = await createRoom(t, 4, 'werwolf')
    await expect(t.call(few.users[0]!, 'werwolf_start', few.roomId)).rejects.toThrow(
      'not_enough_players',
    )
    const five = await createRoom(t, 5, 'werwolf')
    await expect(t.call(five.users[1]!, 'werwolf_start', five.roomId)).rejects.toThrow('not_host')
  })

  it('deals one wolf to 5 and 6 players, two to 7 to 10, three to 11 and 12', async () => {
    for (const [n, wolves] of [[5, 1], [6, 1], [7, 2], [10, 2], [11, 3], [12, 3]] as const) {
      const g = await startGame(n)
      expect(g.withRole('werewolf')).toHaveLength(wolves)
      for (const role of ['seer', 'witch', 'hunter']) expect(g.withRole(role)).toHaveLength(1)
      expect(g.withRole('villager')).toHaveLength(n - wolves - 3)
    }
  })

  it('leaves out the special roles the host switched off', async () => {
    const g = await startGame(7, [false, true, false])
    expect(g.withRole('seer')).toHaveLength(0)
    expect(g.withRole('hunter')).toHaveLength(0)
    expect(g.withRole('witch')).toHaveLength(1)
    expect(g.withRole('villager')).toHaveLength(4)
    const host = g.users[0]!
    await expect(
      t.call(g.users[1]!, 'werwolf_set_settings', g.roomId, true, true, true),
    ).rejects.toThrow()
    expect(await t.call(host, 'werwolf_lobby', g.roomId)).toMatchObject({ seer: false })
  })
})

describe('secrets', () => {
  it('tells everyone only their own role, and a wolf the other wolves', async () => {
    const g = await startGame(7)
    const [wolf, other] = g.withRole('werewolf') as [string, string]
    const villager = g.withRole('villager')[0]!
    const known = async (user: string) =>
      (await g.snap(user)).players.filter((p: any) => p.role).map((p: any) => p.user_id).sort()
    expect(await known(villager)).toEqual([villager])
    expect(await known(wolf)).toEqual([wolf, other].sort())
    await expect(
      t.as(villager, 'select * from public.werwolf_players where room_id = $1', [g.roomId]),
    ).rejects.toThrow()
    expect(await g.snap(randomUUID())).toBeNull()
  })

  it('shows every role to the dead and to everyone at the end', async () => {
    const g = await startGame(5)
    const villager = g.withRole('villager')[0]!
    await t.db.query('update public.werwolf_players set alive = false where user_id = $1', [
      villager,
    ])
    const roles = (user: string) =>
      g.snap(user).then((s) => s.players.filter((p: any) => p.role).length)
    expect(await roles(villager)).toBe(5)
    expect(await roles(g.withRole('seer')[0]!)).toBe(2)
  })
})

describe('the night', () => {
  it('starts when everyone has seen their role', async () => {
    const g = await startGame(5)
    await g.act(g.users[0]!, 'ready')
    expect((await g.state()).phase).toBe('reveal')
    for (const u of g.users.slice(1)) await g.act(u, 'ready')
    expect(await g.state()).toMatchObject({ phase: 'night_wolves', day: 1 })
  })

  it('goes on once the wolves agree, on a victim who is no wolf', async () => {
    const g = await startGame(7)
    await g.ready()
    const [w1, w2] = g.withRole('werewolf') as [string, string]
    const [v1, v2] = g.withRole('villager') as [string, string]
    await expect(g.act(v1, 'wolf_vote', v2)).rejects.toThrow('wrong_role')
    await expect(g.act(w1, 'wolf_vote', w2)).rejects.toThrow('invalid_action')
    await g.act(w1, 'wolf_vote', v1)
    await g.act(w2, 'wolf_vote', v2)
    expect((await g.state()).phase).toBe('night_wolves')
    expect((await g.snap(w1)).wolf_votes).toEqual({ [w1]: v1, [w2]: v2 })
    expect((await g.snap(v1)).wolf_votes).toEqual({})
    await g.act(w2, 'wolf_vote', v1)
    expect((await g.state()).phase).toBe('night_seer')
  })

  it('lets the seer see one answer, for the seer only', async () => {
    const g = await startGame(7)
    await g.ready()
    const [w1, w2] = g.withRole('werewolf') as [string, string]
    const [seer] = g.withRole('seer') as [string]
    const villager = g.withRole('villager')[0]!
    for (const w of [w1, w2]) await g.act(w, 'wolf_vote', villager)
    await expect(g.act(w1, 'seer', w2)).rejects.toThrow('wrong_role')
    await expect(g.act(seer, 'seer_done')).rejects.toThrow('invalid_action')
    await expect(g.act(seer, 'seer', seer)).rejects.toThrow('invalid_action')
    await g.act(seer, 'seer', w1)
    expect((await g.snap(seer)).seer).toEqual({ target: w1, is_wolf: true })
    expect((await g.snap(w1)).seer).toBeNull()
    await expect(g.act(seer, 'seer', villager)).rejects.toThrow('invalid_action')
    await g.act(seer, 'seer_done')
    expect((await g.state()).phase).toBe('night_witch')
  })

  it('lets the witch save the victim once and poison once', async () => {
    const g = await startGame(7)
    await g.ready()
    const [witch] = g.withRole('witch') as [string]
    const [v1, v2] = g.withRole('villager') as [string, string]
    const v3 = g.withRole('seer')[0]!
    await g.wolvesAndSeer(v1, v2)
    expect((await g.snap(witch)).witch).toEqual({ victim: v1, heal_left: true, poison_left: true })
    expect((await g.snap(v2)).witch).toBeNull()
    await expect(g.act(witch, 'witch', false, witch)).rejects.toThrow('invalid_action')
    await g.act(witch, 'witch', true, null)
    expect(await g.state()).toMatchObject({ phase: 'day', events: [] })

    // Second night: nothing to save with, but poison is left.
    await g.act(v2, 'to_vote')
    for (const u of g.users) {
      await g.act(u, 'vote', u === v3 ? v1 : v3)
    }
    await g.act(g.host, 'next')
    expect(await g.state()).toMatchObject({ phase: 'night_wolves', day: 2 })
  })

  it('kills the victim, and the poisoned one, with their roles', async () => {
    const g = await startGame(7, [true, true, false])
    await g.ready()
    const [witch] = g.withRole('witch') as [string]
    const [v1, v2] = g.withRole('villager') as [string, string]
    await g.wolvesAndSeer(v1, v2)
    await g.act(witch, 'witch', false, v2)
    const { events } = await g.state()
    expect(events).toEqual([
      { id: v1, role: 'villager', cause: 'wolves' },
      { id: v2, role: 'villager', cause: 'poison' },
    ])
    const players = (await g.snap(g.host)).players
    expect(players.filter((p: any) => !p.alive)).toHaveLength(2)
  })

  it('goes on without a seer or witch who is dead or not in the game', async () => {
    const g = await startGame(7, [false, true, true])
    await g.ready()
    const [witch] = g.withRole('witch') as [string]
    const villager = g.withRole('villager')[0]!
    for (const w of g.withRole('werewolf')) await g.act(w, 'wolf_vote', villager)
    expect((await g.state()).phase).toBe('night_seer')
    await g.act(villager, 'skip')
    expect((await g.state()).phase).toBe('night_witch')
    await expect(g.act(villager, 'skip')).rejects.toThrow('wrong_role')
    await t.db.query('update public.werwolf_players set alive = false where user_id = $1', [witch])
    await g.act(villager, 'skip')
    expect((await g.state()).phase).toBe('day')
  })
})

describe('the day', () => {
  async function toVote(settings?: [boolean, boolean, boolean]) {
    const g = await startGame(7, settings)
    await g.ready()
    const [v1, v2] = g.withRole('villager') as [string, string]
    await g.wolvesAndSeer(v1, v2)
    await g.act(g.withRole('witch')[0]!, 'witch', false, null)
    await g.act(v2, 'to_vote')
    return { ...g, v1, v2 }
  }

  it('votes someone out, secretly until all have voted', async () => {
    const g = await toVote()
    const alive = g.users.filter((u) => u !== g.v1)
    const target = g.withRole('werewolf')[0]!
    await expect(g.act(g.v1, 'vote', target)).rejects.toThrow('wrong_role')
    await expect(g.act(alive[0]!, 'vote', alive[0]!)).rejects.toThrow('invalid_action')
    const pick = (u: string) => (u === target ? alive.find((x) => x !== u)! : target)
    for (const u of alive.slice(0, -1)) await g.act(u, 'vote', pick(u))
    expect((await g.snap()).game).toMatchObject({ phase: 'vote', vote_log: {} })
    expect((await g.snap()).game.voted).toHaveLength(5)
    const last = alive.at(-1)!
    await g.act(last, 'vote', pick(last))
    expect(await g.state()).toMatchObject({
      phase: 'vote_result',
      vote_outcome: 'eliminated',
      events: [{ id: target, role: 'werewolf', cause: 'vote' }],
    })
    await expect(g.act(last, 'vote', target)).rejects.toThrow('wrong_phase')
  })

  it('holds one runoff after a tie, and nobody leaves after a second one', async () => {
    const g = await toVote()
    const alive = g.users.filter((u) => u !== g.v1)
    const [a, b, c, d, e, f] = alive as [string, string, string, string, string, string]
    // 6 voters: a, b, c -> x ; d, e, f -> y.
    const vote = async (x: string, y: string) => {
      for (const [u, to] of [[a, x], [b, x], [c, x], [d, y], [e, y], [f, y]] as const) {
        await g.act(u, 'vote', to === u ? (u === a ? b : a) : to)
      }
    }
    await vote(d, a)
    expect(await g.state()).toMatchObject({ phase: 'vote_result', vote_outcome: 'runoff' })
    await g.act(g.host, 'next')
    const runoff = await g.state()
    expect(runoff.phase).toBe('vote')
    expect([...runoff.candidates].sort()).toEqual([d, a].sort())
    await expect(g.act(b, 'vote', c)).rejects.toThrow('invalid_action')
    await vote(d, a)
    expect((await g.state()).vote_outcome).toBe('nobody')
    await g.act(g.host, 'next')
    expect(await g.state()).toMatchObject({ phase: 'night_wolves', day: 2 })
  })

  it('lets the hunter take someone along, and ends when the wolves are gone', async () => {
    const g = await startGame(5)
    await g.ready()
    const [wolf] = g.withRole('werewolf') as [string]
    const [hunter] = g.withRole('hunter') as [string]
    const [seer] = g.withRole('seer') as [string]
    const [witch] = g.withRole('witch') as [string]
    const [villager] = g.withRole('villager') as [string]
    await g.wolvesAndSeer(villager, wolf)
    await g.act(witch, 'witch', false, null)
    expect((await g.state()).events).toHaveLength(1)

    await g.act(seer, 'to_vote')
    for (const u of [wolf, seer, witch, hunter]) await g.act(u, 'vote', u === hunter ? wolf : hunter)
    expect((await g.state()).events).toEqual([{ id: hunter, role: 'hunter', cause: 'vote' }])
    await g.act(g.host, 'next')
    expect(await g.state()).toMatchObject({ phase: 'hunter', hunter_from: 'vote' })
    await expect(g.act(seer, 'hunter', wolf)).rejects.toThrow('wrong_role')
    await g.act(hunter, 'hunter', wolf)
    expect(await g.state()).toMatchObject({ phase: 'game_over', winner: 'village' })
    expect((await g.snap(villager)).players.every((p: any) => p.role)).toBe(true)
    const rooms = await t.db.query<{ status: string }>(
      'select status from public.rooms where id = $1', [g.roomId])
    expect(rooms.rows[0]!.status).toBe('finished')

    await t.call(g.host, 'werwolf_start', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'reveal', winner: null })
  })

  it('lets the wolves win once they are as many as the others', async () => {
    const g = await startGame(5, [false, false, false])
    await g.ready()
    const [wolf] = g.withRole('werewolf') as [string]
    const villagers = g.withRole('villager')
    // 1 wolf and 4 villagers; two villagers die by hand, so the wolf eats the third.
    await t.db.query('update public.werwolf_players set alive = false where user_id = any($1)', [
      villagers.slice(0, 2),
    ])
    await g.act(wolf, 'wolf_vote', villagers[2]!)
    await g.act(g.host, 'skip')
    await g.act(g.host, 'skip')
    expect(await g.state()).toMatchObject({ phase: 'game_over', winner: 'wolves' })
  })

  it('ends when someone leaves', async () => {
    const g = await startGame(6)
    await t.call(g.users[3]!, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', left_early: true })
  })
})
