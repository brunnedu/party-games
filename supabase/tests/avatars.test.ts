import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

const FOX = 'fox.1.dots.smile.none.none.none'
const CAT = 'cat.2.wide.grin.round.party.bowtie'

async function setup(n = 3) {
  const room = await createRoom(t, n, 'just-one')
  const { users, code, roomId } = room
  const host = users[0]!
  const player = async (user: string) =>
    (await t.call(host, 'room_snapshot', code)).players.find((p: any) => p.user_id === user)
  const profile = (user: string, name: string | null, avatar: string) =>
    t.call(user, 'set_profile', roomId, name, avatar)
  const start = () => t.call(host, 'just_one_start', roomId)
  const lobby = () => t.call(host, 'return_to_lobby', roomId)
  return { ...room, host, player, profile, start, lobby }
}

describe('profiles', () => {
  it('are free in the lobby before a game', async () => {
    const g = await setup()
    const a = g.users[1]!
    await g.profile(a, ' Anna ', FOX)
    await g.profile(a, 'Anna', CAT)
    expect(await g.player(a)).toMatchObject({ name: 'Anna', avatar: CAT, locked: false })
    await expect(g.profile(a, 'spieler 3', CAT)).rejects.toThrow('name_taken')
  })

  it('refuse an avatar that isn’t one', async () => {
    const g = await setup()
    await expect(g.profile(g.host, 'Anna', '<svg>')).rejects.toThrow()
    await expect(g.profile(g.host, null, 'fox')).rejects.toThrow()
  })

  it('lock when a game starts and stay locked in the next lobby', async () => {
    const g = await setup()
    await g.start()
    await expect(g.profile(g.host, 'Neu', FOX)).rejects.toThrow('wrong_phase')
    await g.lobby()
    await expect(g.profile(g.users[1]!, 'Neu', FOX)).rejects.toThrow('profile_locked')
    await t.call(g.host, 'change_game', g.roomId, 'pi-mal-duume')
    await expect(g.profile(g.users[1]!, 'Neu', FOX)).rejects.toThrow('profile_locked')
  })

  it('never keep the host from changing their own', async () => {
    const g = await setup()
    await g.start()
    // Not in the middle of a game.
    await expect(g.profile(g.host, 'Neu', FOX)).rejects.toThrow('wrong_phase')
    await g.lobby()
    await g.profile(g.host, 'Neu', FOX)
    expect(await g.player(g.host)).toMatchObject({ name: 'Neu', avatar: FOX })
  })

  it('can be freed by the host, until the next game', async () => {
    const g = await setup()
    const a = g.users[1]!
    await g.start()
    await g.lobby()
    await expect(t.call(a, 'unlock_player', g.roomId, a)).rejects.toThrow('not_host')
    await t.call(g.host, 'unlock_player', g.roomId, a)
    await g.profile(a, 'Anna', FOX)
    await g.start()
    expect(await g.player(a)).toMatchObject({ name: 'Anna', locked: true })
  })

  it('give a first avatar at any time, but never replace one that way', async () => {
    const g = await setup()
    await g.start()
    await g.profile(g.host, null, FOX)
    await g.profile(g.host, null, CAT)
    expect((await g.player(g.host)).avatar).toBe(FOX)
  })

  it('come back to someone who left and rejoins', async () => {
    const g = await setup(4)
    const a = g.users[3]!
    await g.profile(a, 'Anna', FOX)
    await g.start()
    await g.lobby()
    await t.call(a, 'leave_room', g.roomId)
    await t.call(a, 'join_room', g.code, 'Jemand anders')
    expect(await g.player(a)).toMatchObject({ name: 'Anna', avatar: FOX, locked: true })
  })

  it('leave the name free if someone else took it meanwhile', async () => {
    const g = await setup(4)
    const [, b, , a] = g.users as [string, string, string, string]
    await g.profile(a, 'Anna', FOX)
    await g.start()
    await g.lobby()
    await t.call(a, 'leave_room', g.roomId)
    await t.call(g.host, 'unlock_player', g.roomId, b)
    await g.profile(b, 'Anna', CAT)
    await t.call(a, 'join_room', g.code, 'Annina')
    expect(await g.player(a)).toMatchObject({ name: 'Annina', avatar: FOX, locked: false })
  })

  it('don’t get in the way of deleting a room', async () => {
    const g = await setup()
    await g.start()
    await t.db.query('delete from rooms where id = $1', [g.roomId])
  })

  it('are not open to the outside', async () => {
    const g = await setup()
    await expect(
      t.as(null, `select public.set_profile($1, 'x', $2)`, [g.roomId, FOX]),
    ).rejects.toThrow()
    await expect(
      t.as(null, `select public.unlock_player($1, $2)`, [g.roomId, g.host]),
    ).rejects.toThrow()
  })
})
