import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

/** 2 categories by 2 rows: a text question, an estimate, a challenge, a text with a note. */
const CONFIG = {
  title: 'Test',
  defaultSeconds: 90,
  points: [100, 200],
  categories: [
    {
      name: 'Eins',
      questions: [
        { type: 'text', question: 'Frage 1?', answer: 'Antwort 1', seconds: 90 },
        { type: 'estimate', question: 'Wie viele?', answer: 120000, tolerance: 3000, unit: 'Stk', seconds: 60 },
      ],
    },
    {
      name: 'Zwei',
      questions: [
        { type: 'challenge', question: 'Mach das', answer: 'So wird bewertet', seconds: 120 },
        { type: 'text', question: 'Frage 4?', answer: 'Antwort 4', seconds: 90, note: 'Geheime Notiz' },
      ],
    },
  ],
}

/** The host is the gamemaster; then a screen, two phones for team A, one for B. */
async function setup(opts: { config?: unknown; gm?: boolean; start?: boolean } = {}) {
  const room = await createRoom(t, 5, 'quizbrett')
  const [host, screen, a1, a2, b1] = room.users as [string, string, string, string, string]
  const { roomId } = room
  const roles: [string, string][] = [
    [host, opts.gm === false ? 'screen' : 'gm'],
    [screen, 'screen'],
    [a1, 'a'],
    [a2, 'a'],
    [b1, 'b'],
  ]
  for (const [u, r] of roles) await t.call(u, 'quizbrett_set_role', roomId, r)
  await t.call(host, 'quizbrett_set_config', roomId, JSON.stringify(opts.config ?? CONFIG))
  if (opts.start !== false) await t.call(host, 'quizbrett_start', roomId)
  const snap = (u: string = host) => t.call(u, 'quizbrett_snapshot', roomId)
  const step = async () => (await snap()).game.step
  const act = async (u: string, fn: string, ...args: unknown[]) =>
    t.call(u, `quizbrett_${fn}`, roomId, await step(), ...args)
  const picker = async () => (await snap()).game.turn as 0 | 1
  const row = async () =>
    (await t.db.query<any>('select * from public.quizbrett_games where room_id = $1', [roomId]))
      .rows[0]
  const status = async () =>
    (await t.db.query<any>('select status from public.rooms where id = $1', [roomId])).rows[0]
      .status
  return { ...room, host, screen, a1, a2, b1, snap, act, step, picker, row, status }
}

describe('lobby', () => {
  it('needs the host, a valid config, both teams and a screen or gamemaster', async () => {
    const g = await setup({ start: false })
    await expect(t.call(g.a1, 'quizbrett_start', g.roomId)).rejects.toThrow('not_host')
    await expect(
      t.call(g.host, 'quizbrett_set_config', g.roomId, JSON.stringify({ points: [1] })),
    ).rejects.toThrow('quizbrett_invalid_config')
    await expect(t.call(g.a1, 'quizbrett_set_config', g.roomId, JSON.stringify(CONFIG))).rejects.toThrow(
      'not_host',
    )

    const empty = await createRoom(t, 3, 'quizbrett')
    await t.call(empty.users[0]!, 'quizbrett_set_config', empty.roomId, JSON.stringify(CONFIG))
    await expect(t.call(empty.users[0]!, 'quizbrett_start', empty.roomId)).rejects.toThrow(
      'quizbrett_not_ready',
    )
    await t.call(empty.users[0]!, 'quizbrett_set_role', empty.roomId, 'screen')
    await t.call(empty.users[1]!, 'quizbrett_set_role', empty.roomId, 'a')
    await expect(t.call(empty.users[0]!, 'quizbrett_start', empty.roomId)).rejects.toThrow(
      'quizbrett_not_ready',
    )
    await t.call(empty.users[2]!, 'quizbrett_set_role', empty.roomId, 'b')
    await t.call(empty.users[0]!, 'quizbrett_start', empty.roomId)
  })

  it('keeps names, starter and roles, and does not show the questions', async () => {
    const g = await setup({ start: false })
    await t.call(g.a1, 'quizbrett_set_team_name', g.roomId, 0, 'Füchse')
    await expect(t.call(g.a1, 'quizbrett_set_team_name', g.roomId, 1, 'Nein')).rejects.toThrow(
      'wrong_role',
    )
    await t.call(g.b1, 'quizbrett_set_team_name', g.roomId, 1, 'Bären')
    await t.call(g.host, 'quizbrett_set_starter', g.roomId, 1)
    await expect(t.call(g.a1, 'quizbrett_set_starter', g.roomId, 1)).rejects.toThrow('wrong_role')
    const lobby = await t.call(g.a2, 'quizbrett_lobby', g.roomId)
    expect(lobby.names).toEqual(['Füchse', 'Bären'])
    expect(lobby.starter).toBe(1)
    expect(lobby.roles).toHaveLength(5)
    expect(lobby.config.categories).toEqual(['Eins', 'Zwei'])
    expect(JSON.stringify(lobby)).not.toContain('Antwort')
    await t.call(g.host, 'quizbrett_start', g.roomId)
    expect((await g.snap()).game.turn).toBe(1)
    expect((await g.snap()).game.names).toEqual(['Füchse', 'Bären'])
  })

  it('does not let clients read the tables', async () => {
    const g = await setup()
    for (const table of ['quizbrett_games', 'quizbrett_settings', 'quizbrett_players']) {
      await expect(t.as(g.host, `select * from public.${table}`)).rejects.toThrow()
    }
  })

  it('drops a device from its role when it leaves, and keeps playing', async () => {
    const g = await setup()
    await t.db.query('delete from public.players where room_id = $1 and user_id = $2', [
      g.roomId,
      g.a2,
    ])
    expect((await g.snap()).roles).toHaveLength(4)
    expect(await g.status()).toBe('playing')
  })
})

describe('secrecy', () => {
  it('shows no solution, note or answers to the screen and the phones', async () => {
    const g = await setup()
    const turn = await g.picker()
    const teamPhone = turn === 0 ? g.a1 : g.b1
    await g.act(teamPhone, 'pick', 1, 1)
    await g.act(g.a1, 'answer', 0, 'Antwort A')
    await g.act(g.b1, 'answer', 1, 'Antwort B')

    const screen = await g.snap(g.screen)
    expect(screen.game.question.text).toBe('Frage 4?')
    expect(screen.game.question.answer).toBeNull()
    expect(screen.game.question.note).toBeNull()
    expect(screen.game.answers).toEqual({})
    expect(screen.game.submitted).toEqual([true, true])
    expect(JSON.stringify(screen)).not.toContain('Antwort 4')
    expect(JSON.stringify(screen)).not.toContain('Geheime')
    expect(JSON.stringify(screen)).not.toContain('Antwort B')

    const a = await g.snap(g.a1)
    expect(a.game.answers).toEqual({ '0': 'Antwort A' })
    expect(JSON.stringify(a)).not.toContain('Antwort B')
    expect((await g.snap(g.a2)).game.answers).toEqual({ '0': 'Antwort A' })
    expect((await g.snap(g.b1)).game.answers).toEqual({ '1': 'Antwort B' })

    const gm = await g.snap(g.host)
    expect(gm.game.question.answer).toBe('Antwort 4')
    expect(gm.game.question.note).toBe('Geheime Notiz')
    expect(gm.game.answers).toEqual({ '0': 'Antwort A', '1': 'Antwort B' })
  })

  it('uncovers the answers first, the solution after that', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 0)
    await g.act(g.a1, 'answer', 0, 'A')
    await g.act(g.b1, 'answer', 1, 'B')
    await g.act(g.host, 'uncover')
    const s = await g.snap(g.screen)
    expect(s.game.phase).toBe('uncovered')
    expect(s.game.answers).toEqual({ '0': 'A', '1': 'B' })
    expect(s.game.question.answer).toBeNull()
    await g.act(g.host, 'solution')
    const after = await g.snap(g.screen)
    expect(after.game.question.answer).toBe('Antwort 1')
    expect(after.game.question.note).toBeNull()
  })
})

describe('a round', () => {
  it('only the team at turn, the screen or the gamemaster picks a field', async () => {
    const g = await setup()
    const turn = await g.picker()
    const other = turn === 0 ? g.b1 : g.a1
    await expect(g.act(other, 'pick', 0, 0)).rejects.toThrow('wrong_role')
    await expect(g.act(g.host, 'pick', 5, 0)).rejects.toThrow('wrong_phase')
    await g.act(turn === 0 ? g.a2 : g.b1, 'pick', 0, 0)
    expect((await g.snap()).game.phase).toBe('question')
  })

  it('judges, gives the turn to the other team and plays a field only once', async () => {
    const g = await setup()
    const first = await g.picker()
    await g.act(g.host, 'pick', 0, 0)
    await g.act(g.host, 'uncover')
    await g.act(g.host, 'solution')
    const deltas = first === 0 ? '{100,50}' : '{50,100}'
    await g.act(g.host, 'judge', deltas)
    const s = await g.snap()
    expect(s.game.scores).toEqual(first === 0 ? [100, 50] : [50, 100])
    expect(s.game.turn).toBe(1 - first)
    expect(s.game.phase).toBe('board')
    expect(s.game.played).toEqual(['0-0'])
    await expect(g.act(g.host, 'pick', 0, 0)).rejects.toThrow('wrong_phase')
  })

  it('does not accept more points than the field is worth, or a stale step', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 0)
    await g.act(g.host, 'uncover')
    const stale = await g.step()
    await g.act(g.host, 'solution')
    await expect(g.act(g.host, 'judge', '{101,0}')).rejects.toThrow('wrong_phase')
    await expect(g.act(g.host, 'judge', '{-50,0}')).rejects.toThrow('wrong_phase')
    await expect(t.call(g.host, 'quizbrett_judge', g.roomId, stale, '{0,0}')).rejects.toThrow(
      'wrong_phase',
    )
  })

  it('lets only the screen and the gamemaster run the game', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 0)
    for (const fn of ['uncover', 'solution', 'cancel'] as const) {
      await expect(g.act(g.a1, fn)).rejects.toThrow('wrong_role')
    }
    await expect(g.act(g.a1, 'timer', 'start')).rejects.toThrow('wrong_role')
    await expect(g.act(g.a1, 'adjust', 0, 50)).rejects.toThrow('wrong_role')
  })

  it('lets a team write for itself only, any number of times until uncovered', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 0)
    await expect(g.act(g.a1, 'answer', 1, 'fremd')).rejects.toThrow('wrong_role')
    await g.act(g.a1, 'answer', 0, 'erste')
    await g.act(g.a2, 'answer', 0, 'zweite')
    expect((await g.snap(g.host)).game.answers).toEqual({ '0': 'zweite' })
    await g.act(g.a1, 'answer', 0, '')
    expect((await g.snap(g.host)).game.submitted).toEqual([false, false])
    await g.act(g.host, 'answer', 1, 'vom Spielleiter')
    expect((await g.snap(g.host)).game.answers).toEqual({ '1': 'vom Spielleiter' })
    await g.act(g.host, 'uncover')
    await expect(g.act(g.a1, 'answer', 0, 'zu spät')).rejects.toThrow('wrong_phase')
  })

  it('has no answers for challenges and no uncover step', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 1, 0)
    await expect(g.act(g.a1, 'answer', 0, 'x')).rejects.toThrow('invalid_answer')
    await expect(g.act(g.host, 'uncover')).rejects.toThrow('wrong_phase')
    await g.act(g.host, 'solution')
    expect((await g.snap(g.screen)).game.question.answer).toBe('So wird bewertet')
  })

  it('cancels an open question without points', async () => {
    const g = await setup()
    const first = await g.picker()
    await g.act(g.host, 'pick', 0, 1)
    await g.act(g.host, 'cancel')
    const s = await g.snap()
    expect(s.game.phase).toBe('board')
    expect(s.game.played).toEqual([])
    expect(s.game.turn).toBe(first)
    expect(s.game.question).toBeNull()
  })
})

describe('timer', () => {
  it('starts only on request, pauses, adds 30 seconds and resets', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 1)
    let s = await g.snap(g.screen)
    expect(s.game.timer).toEqual({ left_ms: 60000, running: false })
    await g.act(g.host, 'timer', 'start')
    await expect(g.act(g.host, 'timer', 'start')).rejects.toThrow('wrong_phase')
    expect((await g.snap(g.a1)).game.timer.running).toBe(true)
    await g.act(g.host, 'timer', 'pause')
    s = await g.snap()
    expect(s.game.timer.running).toBe(false)
    expect(s.game.timer.left_ms).toBeLessThanOrEqual(60000)
    await g.act(g.host, 'timer', 'add')
    expect((await g.snap()).game.timer.left_ms).toBeGreaterThan(60000 - 5000 + 30000 - 1)
    await g.act(g.host, 'timer', 'reset')
    expect((await g.snap()).game.timer).toEqual({ left_ms: 60000, running: false })
    await g.act(g.host, 'timer', 'start')
    await g.act(g.host, 'uncover')
    expect((await g.snap()).game.timer.running).toBe(false)
  })
})

describe('undo and corrections', () => {
  it('takes back a judgement and opens that field at its solution again', async () => {
    const g = await setup()
    const first = await g.picker()
    await g.act(g.host, 'pick', 0, 0)
    await g.act(g.a1, 'answer', 0, 'Meine')
    await g.act(g.host, 'uncover')
    await g.act(g.host, 'solution')
    await g.act(g.host, 'judge', '{100,0}')
    await g.act(g.host, 'undo')
    const s = await g.snap()
    expect(s.game.scores).toEqual([0, 0])
    expect(s.game.played).toEqual([])
    expect(s.game.turn).toBe(first)
    expect(s.game.phase).toBe('solution')
    expect(s.game.answers).toEqual({ '0': 'Meine' })
    expect(s.game.history).toEqual([])
  })

  it('undoes several judgements and corrections in order', async () => {
    const g = await setup()
    const judge = async (c: number, r: number, deltas: string) => {
      await g.act(g.host, 'pick', c, r)
      await g.act(g.host, 'solution').catch(async () => {
        await g.act(g.host, 'uncover')
        await g.act(g.host, 'solution')
      })
      await g.act(g.host, 'judge', deltas)
    }
    await judge(0, 0, '{100,0}')
    await judge(1, 1, '{0,200}')
    await g.act(g.host, 'adjust', 0, 50)
    expect((await g.snap()).game.scores).toEqual([150, 200])
    await g.act(g.host, 'undo')
    expect((await g.snap()).game.scores).toEqual([100, 200])
    await g.act(g.host, 'cancel').catch(() => undefined)
    await g.act(g.host, 'undo')
    await g.act(g.host, 'cancel')
    await g.act(g.host, 'undo')
    expect((await g.snap()).game.scores).toEqual([0, 0])
    expect((await g.snap()).game.played).toEqual([])
  })

  it('can not undo during a question, and an adjustment stays within 50', async () => {
    const g = await setup()
    await g.act(g.host, 'pick', 0, 0)
    await expect(g.act(g.host, 'undo')).rejects.toThrow('wrong_phase')
    await expect(g.act(g.host, 'adjust', 0, 100)).rejects.toThrow('wrong_phase')
    await g.act(g.host, 'adjust', 1, -50)
    expect((await g.snap()).game.scores).toEqual([0, -50])
  })
})

describe('the end', () => {
  it('ends when every field is played, and reopens when one is marked open', async () => {
    const g = await setup()
    const keys: [number, number][] = [[0, 0], [0, 1], [1, 0], [1, 1]]
    for (const [c, r] of keys) {
      await g.act(g.host, 'pick', c, r)
      if ((c === 1 && r === 0) === false) await g.act(g.host, 'uncover')
      await g.act(g.host, 'solution')
      await g.act(g.host, 'judge', '{0,0}')
    }
    expect((await g.snap()).game.phase).toBe('over')
    expect(await g.status()).toBe('finished')
    await g.act(g.host, 'mark', 1, 1, false)
    expect((await g.snap()).game.phase).toBe('board')
    expect(await g.status()).toBe('playing')
    await g.act(g.host, 'mark', 1, 1, true)
    expect((await g.snap()).game.phase).toBe('over')
  })

  it('plays again with the same config and roles', async () => {
    const g = await setup()
    await g.act(g.host, 'mark', 0, 0, true)
    await t.db.query(`update public.rooms set status = 'finished' where id = $1`, [g.roomId])
    await t.call(g.host, 'quizbrett_start', g.roomId)
    const s = await g.snap()
    expect(s.game.played).toEqual([])
    expect(s.game.scores).toEqual([0, 0])
    expect(s.roles).toHaveLength(5)
  })
})
