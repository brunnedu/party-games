import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

const room = async (id: string) =>
  (await t.db.query<any>('select * from rooms where id = $1', [id])).rows[0]
const players = async (id: string) =>
  (
    await t.db.query<any>(
      'select user_id, name, seat_order from players where room_id = $1 order by seat_order',
      [id],
    )
  ).rows

describe('change_game', () => {
  it('lets the host pick another game and keeps the players', async () => {
    const { users, roomId } = await createRoom(t, 4, 'just-one')
    const before = await players(roomId)
    await t.call(users[0]!, 'change_game', roomId, 'pi-mal-duume')
    expect((await room(roomId)).game_type).toBe('pi-mal-duume')
    expect(await players(roomId)).toEqual(before)
    expect((await room(roomId)).host_id).toBe(users[0])
  })

  it('does nothing when the game is the same', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    const version = (await room(roomId)).version
    await t.call(users[0]!, 'change_game', roomId, 'just-one')
    expect((await room(roomId)).version).toBe(version)
  })

  it('is only for the host, in the lobby, with a known game', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    await expect(t.call(users[1]!, 'change_game', roomId, 'pi-mal-duume')).rejects.toThrow(
      'not_host',
    )
    await expect(t.call(users[0]!, 'change_game', roomId, 'nonsense')).rejects.toThrow(
      'unknown_game',
    )
    await expect(t.call(randomOutsider(), 'change_game', roomId, 'pi-mal-duume')).rejects.toThrow(
      'not_in_room',
    )
    await t.call(users[0]!, 'just_one_start', roomId)
    await expect(t.call(users[0]!, 'change_game', roomId, 'pi-mal-duume')).rejects.toThrow(
      'wrong_phase',
    )
  })

  it('refuses a game with fewer seats than people, but not one that needs more', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    await expect(t.call(users[0]!, 'change_game', roomId, 'gspaengschtli')).rejects.toThrow(
      'too_many_players',
    )
    const small = await createRoom(t, 2, 'gspaengschtli')
    await t.call(small.users[0]!, 'change_game', small.roomId, 'pi-mal-duume')
    expect((await room(small.roomId)).game_type).toBe('pi-mal-duume')
  })

  it('clears what an earlier game left behind', async () => {
    const { users, roomId } = await createRoom(t, 4, 'pi-mal-duume')
    await t.call(users[0]!, 'pimal_start', roomId)
    const count = async () =>
      Number(
        (await t.db.query<any>('select count(*) n from pimal_games where room_id = $1', [roomId]))
          .rows[0].n,
      )
    expect(await count()).toBe(1)
    await t.call(users[0]!, 'return_to_lobby', roomId)
    await t.call(users[0]!, 'change_game', roomId, 'just-one')
    expect(await count()).toBe(0)
    // The new game runs, and a stale Pi row can't act when someone leaves.
    await t.call(users[0]!, 'just_one_start', roomId)
    await t.call(users[3]!, 'leave_room', roomId)
    expect((await room(roomId)).status).toBe('playing')
    expect((await room(roomId)).game_type).toBe('just-one')
  })

  it('clears every game table there is', async () => {
    const roots = (
      await t.db.query<{ table_name: string }>(
        `select table_name from information_schema.columns
         where table_schema = 'public' and column_name = 'room_id'
           and table_name like '%\_games'`,
      )
    ).rows.map((r) => r.table_name)
    expect(roots.length).toBeGreaterThanOrEqual(14)
    const source = (
      await t.db.query<{ src: string }>(
        `select pg_get_functiondef('private.clear_game_rows(uuid)'::regprocedure) src`,
      )
    ).rows[0]!.src
    for (const table of roots) expect(source, table).toContain(`public.${table} `)
  })

  it('is not open to the outside', async () => {
    const { roomId } = await createRoom(t, 3, 'just-one')
    await expect(t.as(null, `select public.change_game($1, 'pi-mal-duume')`, [roomId])).rejects.toThrow()
    await expect(t.as(null, `select public.rename_player($1, 'x')`, [roomId])).rejects.toThrow()
  })
})

describe('rename_player', () => {
  it('changes only the caller’s name, in the lobby', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    await t.call(users[1]!, 'rename_player', roomId, '  Anna ')
    expect((await players(roomId)).map((p: any) => p.name)).toEqual(['Spieler 1', 'Anna', 'Spieler 3'])
    // Seats stay, so the avatar stays too.
    expect((await players(roomId)).map((p: any) => p.seat_order)).toEqual([1, 2, 3])
  })

  it('keeps names unique, case aside, but allows keeping one’s own', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    await expect(t.call(users[1]!, 'rename_player', roomId, 'spieler 3')).rejects.toThrow(
      'name_taken',
    )
    await t.call(users[1]!, 'rename_player', roomId, 'SPIELER 2')
    await expect(t.call(users[1]!, 'rename_player', roomId, '   ')).rejects.toThrow()
  })

  it('is not possible during a game', async () => {
    const { users, roomId } = await createRoom(t, 3, 'just-one')
    await t.call(users[0]!, 'just_one_start', roomId)
    await expect(t.call(users[1]!, 'rename_player', roomId, 'Anna')).rejects.toThrow('wrong_phase')
  })
})

function randomOutsider() {
  return crypto.randomUUID()
}
