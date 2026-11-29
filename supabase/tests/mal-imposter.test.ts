import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

async function startGame(n = 4) {
  const room = await createRoom(t, n, 'mal-imposter')
  const { users, roomId } = room
  const host = users[0]!
  await t.call(host, 'mal_imposter_start', roomId)

  const snap = (user: string) => t.call(user, 'mal_imposter_snapshot', roomId)
  const state = async () => (await snap(host)).game
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `mal_imposter_${fn}`, roomId, (await state()).round_no, ...args)

  /** Who is who, read directly from the database (no client could do this). */
  const secret = async () => {
    const { round_no, player_ids } = await state()
    const { rows } = await t.db.query<any>(
      'select * from public.mal_imposter_roles where room_id = $1 and round_no = $2',
      [roomId, round_no],
    )
    const imposter = rows.find((r) => r.is_imposter).player_id as string
    return {
      imposter,
      word: rows.find((r) => r.word).word as string,
      others: (player_ids as string[]).filter((p) => p !== imposter),
    }
  }

  const drawer = async () => {
    const game = await state()
    return game.turns[game.turn_no - 1] as string
  }
  const draw = async (user: string, points: unknown = [10, 20, 30, 40]) =>
    act(user, 'draw', (await state()).turn_no, points)
  const drawAll = async () => {
    while ((await state()).phase === 'drawing') await draw(await drawer())
  }
  const vote = async (voter: string, target: string) => {
    const { vote_no } = await state()
    return act(voter, 'vote', vote_no, target)
  }
  /** Everyone votes for `target`; the target votes for someone else. */
  const voteFor = async (target: string) => {
    const { player_ids } = await state()
    for (const p of player_ids as string[]) {
      await vote(p, p === target ? player_ids.find((o: string) => o !== p) : target)
    }
  }
  /** Two against two in a room of four: a and b each get two votes. */
  const tie = async (a: string, b: string) => {
    const [c, d] = (await state()).player_ids.filter((p: string) => p !== a && p !== b)
    await vote(a, b)
    await vote(b, a)
    await vote(c, a)
    await vote(d, b)
  }
  /** Draws every line, then catches the imposter. */
  const catchImposter = async () => {
    await drawAll()
    await voteFor((await secret()).imposter)
  }
  const scoreOf = async (user: string) => (await snap(host)).scores[user] ?? 0
  const goOffline = (ids: string[]) =>
    t.db.query(
      `update private.heartbeats set last_seen = now() - interval '2 minutes'
       where room_id = $1 and user_id = any($2)`,
      [roomId, ids],
    )
  return {
    ...room, host, snap, state, act, secret, drawer, draw, drawAll, vote, voteFor, tie,
    catchImposter, scoreOf, goOffline,
  }
}

/** Starts games until the host is (or isn't) the imposter. */
async function startGameWhere(hostIsImposter: boolean, n = 4) {
  let g = await startGame(n)
  while (((await g.secret()).imposter === g.host) !== hostIsImposter) g = await startGame(n)
  return g
}

describe('a new round', () => {
  it('has one imposter and two turns each in the same order', async () => {
    const g = await startGame(5)
    const game = await g.state()
    const { others } = await g.secret()
    expect([...game.player_ids].sort()).toEqual([...g.users].sort())
    expect(game.color_ids).toEqual(game.player_ids)
    expect(game.turns).toEqual([...game.player_ids, ...game.player_ids])
    expect(others).toHaveLength(4)
    expect(game).toMatchObject({ phase: 'drawing', turn_no: 1, imposter_id: null, word: null })
    expect(game).not.toHaveProperty('used_words')
  })

  it('takes the word from the shown category and changes category', async () => {
    const g = await startGame(3)
    const words: string[] = []
    let previous = ''
    for (let i = 0; i < 20; i++) {
      const { category } = await g.state()
      const { word } = await g.secret()
      const { rows } = await t.db.query<any>(
        'select category from private.mal_imposter_words where word = $1',
        [word],
      )
      expect(rows[0].category).toBe(category)
      expect(category).not.toBe(previous)
      previous = category
      words.push(word)
      await g.act(g.host, 'cancel_round')
      await g.act(g.host, 'next_round')
    }
    expect(new Set(words).size).toBe(20)
  }, 60_000)

  it('starts over once every word was played', async () => {
    const g = await startGame(3)
    await g.act(g.host, 'cancel_round')
    await t.db.query(
      `update public.mal_imposter_games
       set used_words = array(select word from private.mal_imposter_words)
       where room_id = $1`,
      [g.roomId],
    )
    await g.act(g.host, 'next_round')
    expect((await g.secret()).word).toBeTruthy()
  })
})

describe('drawing', () => {
  it('takes one line from the player whose turn it is, then the next', async () => {
    const g = await startGame()
    const { player_ids } = await g.state()
    const [first, second] = player_ids as [string, string]
    await expect(g.draw(second)).rejects.toThrow('wrong_role')
    await g.draw(first, [0, 0, 500, 1000])
    expect(await g.state()).toMatchObject({ turn_no: 2, phase: 'drawing' })
    expect((await g.snap(second)).lines).toEqual([{ player_id: first, points: [0, 0, 500, 1000] }])
    // A repeated request for the first turn doesn't count again.
    await expect(g.act(first, 'draw', 1, [1, 1])).rejects.toThrow('wrong_phase')
  })

  it('rejects broken lines but accepts a dot', async () => {
    const g = await startGame()
    const user = await g.drawer()
    const broken = [
      null,
      [],
      [5],
      [1, 2, 3],
      [-1, 5],
      [5, 1001],
      [5, null],
      [[1, 2], [3, 4]],
      Array(4002).fill(1),
    ]
    for (const points of broken) {
      await expect(g.draw(user, points), JSON.stringify(points)?.slice(0, 40)).rejects.toThrow(
        'invalid_line',
      )
    }
    await g.draw(user, [500, 500])
    expect((await g.snap(user)).lines).toHaveLength(1)
  })

  it('starts the vote after two lines each', async () => {
    const g = await startGame(3)
    for (let i = 0; i < 6; i++) {
      expect((await g.state()).phase).toBe('drawing')
      await g.draw(await g.drawer())
    }
    expect((await g.state()).phase).toBe('voting')
    expect((await g.snap(g.host)).lines).toHaveLength(6)
    await expect(g.act(g.host, 'draw', 7, [1, 1])).rejects.toThrow('wrong_phase')
  })

  it('lets the host skip only an offline player, one line at a time', async () => {
    const g = await startGame()
    // Make sure it is someone else's turn.
    while ((await g.drawer()) === g.host) await g.draw(g.host)
    const slow = await g.drawer()
    const { turn_no, turns } = await g.state()
    const other = g.users.find((u) => u !== g.host && u !== slow)!
    await expect(g.act(g.host, 'skip_turn', turn_no)).rejects.toThrow('players_still_here')
    await g.goOffline([slow])
    await expect(g.act(other, 'skip_turn', turn_no)).rejects.toThrow('not_host')
    await g.act(g.host, 'skip_turn', turn_no)
    const after = await g.state()
    expect(after.turn_no).toBe(turn_no)
    expect(after.turns).toHaveLength(turns.length - 1)
    await expect(g.act(g.host, 'skip_turn', turn_no + 1)).rejects.toThrow('wrong_phase')
  })

  it('clears the drawing for the next round', async () => {
    const g = await startGame()
    await g.draw(await g.drawer())
    await g.act(g.host, 'cancel_round')
    expect((await g.snap(g.host)).lines).toHaveLength(1)
    await g.act(g.host, 'next_round')
    expect((await g.snap(g.host)).lines).toEqual([])
  })
})

describe('secrets', () => {
  it('lets players read only their own role, even directly', async () => {
    const g = await startGame()
    const { imposter, word, others } = await g.secret()
    for (const user of g.users) {
      const rows = await t.as<any>(user, 'select * from mal_imposter_roles where room_id = $1', [
        g.roomId,
      ])
      expect(rows).toHaveLength(1)
      expect(rows[0].player_id).toBe(user)
    }
    expect((await g.snap(imposter)).role).toEqual({ is_imposter: true, word: null })
    expect((await g.snap(others[0]!)).role).toEqual({ is_imposter: false, word })
    expect(JSON.stringify(await g.snap(imposter))).not.toContain(word)
  })

  it('shows nothing to outsiders and blocks writes and internals', async () => {
    const g = await startGame()
    await g.draw(await g.drawer())
    const outsider = randomUUID()
    for (const table of ['games', 'lines', 'roles', 'votes', 'scores']) {
      expect(await t.as(outsider, `select * from mal_imposter_${table}`)).toEqual([])
      await expect(t.as(g.users[1]!, `delete from mal_imposter_${table}`)).rejects.toThrow(
        /permission denied/,
      )
    }
    await expect(
      t.as(g.users[1]!, 'select * from private.mal_imposter_words'),
    ).rejects.toThrow(/permission denied/)
    await expect(
      t.as(g.users[1]!, `select private.mal_imposter_finish($1, 'escaped')`, [g.roomId]),
    ).rejects.toThrow(/permission denied/)
  })

  it('keeps votes secret until everyone has voted', async () => {
    const g = await startGame()
    const [a, b, c, d] = g.users as [string, string, string, string]
    await g.drawAll()
    await g.vote(a, b)
    await g.vote(b, c)
    expect((await g.snap(a)).votes).toEqual([{ vote_no: 1, voter_id: a, target_id: b }])
    expect((await g.snap(c)).votes).toEqual([])
    await g.vote(c, b)
    await g.vote(d, b)
    expect((await g.snap(c)).votes).toHaveLength(4)
  })
})

describe('voting, guessing and scoring', () => {
  it('gives the imposter 2 points for escaping', async () => {
    const g = await startGame()
    const { imposter, word, others } = await g.secret()
    await g.drawAll()
    await g.voteFor(others[0]!)
    expect(await g.state()).toMatchObject({
      phase: 'round_result', outcome: 'escaped', imposter_id: imposter,
      accused_id: others[0], word,
    })
    expect(await g.scoreOf(imposter)).toBe(2)
    for (const o of others) expect(await g.scoreOf(o)).toBe(0)
  })

  it('lets the host judge the spoken guess after showing the word', async () => {
    const g = await startGameWhere(false)
    const { imposter, word, others } = await g.secret()
    await g.catchImposter()
    expect(await g.state()).toMatchObject({ phase: 'guessing', imposter_id: imposter, word: null })
    expect((await g.snap(imposter)).role.word).toBeNull()
    await expect(g.act(g.host, 'judge_guess', true)).rejects.toThrow('wrong_phase')
    const someone = others.find((p) => p !== g.host)!
    await expect(g.act(someone, 'reveal_word')).rejects.toThrow('wrong_role')
    await expect(g.act(imposter, 'reveal_word')).rejects.toThrow('wrong_role')
    await expect(g.act(g.host, 'cancel_round')).rejects.toThrow('wrong_phase')

    await g.act(g.host, 'reveal_word')
    expect(await g.state()).toMatchObject({ phase: 'guessing', word })
    expect((await g.snap(imposter)).game.word).toBe(word)
    await expect(g.act(someone, 'judge_guess', true)).rejects.toThrow('wrong_role')
    await g.act(g.host, 'judge_guess', true)
    expect(await g.state()).toMatchObject({ phase: 'round_result', outcome: 'caught_guessed' })
    expect(await g.scoreOf(imposter)).toBe(1)
    for (const o of others) expect(await g.scoreOf(o)).toBe(0)
  })

  it('gives everyone else a point for a wrong guess', async () => {
    const g = await startGameWhere(false)
    const { imposter, others } = await g.secret()
    await g.catchImposter()
    await g.act(g.host, 'reveal_word')
    await g.act(g.host, 'judge_guess', false)
    expect((await g.state()).outcome).toBe('caught_missed')
    expect(await g.scoreOf(imposter)).toBe(0)
    for (const o of others) expect(await g.scoreOf(o)).toBe(1)
  })

  it('lets the next player judge when the host is the imposter', async () => {
    const g = await startGameWhere(true)
    await g.catchImposter()
    const { deputy_id, player_ids } = await g.state()
    const next = player_ids[(player_ids.indexOf(g.host) + 1) % player_ids.length]
    expect(deputy_id).toBe(next)
    await expect(g.act(g.host, 'reveal_word')).rejects.toThrow('wrong_role')
    await g.act(deputy_id, 'reveal_word')
    await expect(g.act(g.host, 'judge_guess', true)).rejects.toThrow('wrong_role')
    await g.act(deputy_id, 'judge_guess', true)
    expect((await g.state()).outcome).toBe('caught_guessed')
  })

  it('picks another judge if the deputy goes offline or leaves', async () => {
    const g = await startGameWhere(true, 5)
    await g.catchImposter()
    const first = (await g.state()).deputy_id
    await expect(g.act(g.host, 'new_deputy')).rejects.toThrow('players_still_here')
    await g.goOffline([first])
    await g.act(g.host, 'new_deputy')
    const second = (await g.state()).deputy_id
    expect(second).not.toBe(first)
    await t.call(second, 'leave_room', g.roomId)
    const third = (await g.state()).deputy_id
    expect([g.host, second]).not.toContain(third)
    await g.act(third, 'reveal_word')
    await g.act(third, 'judge_guess', false)
    expect((await g.state()).phase).toBe('round_result')
  })

  it('holds a run-off after a tie; a second tie lets the imposter escape', async () => {
    const g = await startGame()
    const [a, b, c, d] = g.users as [string, string, string, string]
    const { imposter } = await g.secret()
    await g.drawAll()
    await g.tie(a, b)
    const game = await g.state()
    expect(game).toMatchObject({ phase: 'voting', vote_no: 2, voted_ids: [] })
    expect([...game.candidate_ids].sort()).toEqual([a, b].sort())
    await expect(g.vote(a, c)).rejects.toThrow('invalid_vote')
    await expect(g.act(d, 'vote', 1, a)).rejects.toThrow('wrong_phase')
    await g.tie(a, b)
    expect(await g.state()).toMatchObject({ phase: 'round_result', outcome: 'escaped' })
    expect(await g.scoreOf(imposter)).toBe(2)
  })

  it('validates votes', async () => {
    const g = await startGame()
    const [a, b] = g.users as [string, string]
    await expect(g.vote(a, b)).rejects.toThrow('wrong_phase')
    await g.drawAll()
    await expect(g.vote(a, a)).rejects.toThrow('invalid_vote')
    await expect(g.vote(a, randomUUID())).rejects.toThrow('invalid_vote')
  })
})

describe('between rounds', () => {
  it('lets new players join only between rounds', async () => {
    const g = await startGame()
    const late = randomUUID()
    await expect(t.call(late, 'join_room', g.code, 'Spät')).rejects.toThrow('game_running')
    await g.act(g.host, 'cancel_round')
    await t.call(late, 'join_room', g.code, 'Spät')
    expect((await g.snap(late)).role).toBeNull()
    await g.act(g.host, 'next_round')
    expect((await g.state()).player_ids).toContain(late)
  })

  it('ends the game on request and starts fresh from the lobby', async () => {
    const g = await startGame()
    await expect(g.act(g.host, 'end_game')).rejects.toThrow('wrong_phase')
    await g.act(g.host, 'cancel_round')
    await expect(g.act(g.users[1]!, 'end_game')).rejects.toThrow('not_host')
    await g.act(g.host, 'end_game')
    expect((await g.state()).phase).toBe('game_over')
    await t.call(g.host, 'return_to_lobby', g.roomId)
    await t.call(g.host, 'mal_imposter_start', g.roomId)
    expect(await g.state()).toMatchObject({ round_no: 1, phase: 'drawing' })
    expect((await g.snap(g.host)).lines).toEqual([])
  })

  it('does not let another game’s room start it', async () => {
    const { users, roomId } = await createRoom(t, 3)
    await expect(t.call(users[0]!, 'mal_imposter_start', roomId)).rejects.toThrow('wrong_phase')
  })
})

describe('leaving players', () => {
  it('cancels the round without points when the imposter leaves', async () => {
    const g = await startGameWhere(false)
    const { imposter } = await g.secret()
    await t.call(imposter, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'round_result', outcome: 'cancelled' })
    expect((await g.snap(g.host)).scores).toEqual({})
  })

  it('keeps a leaver’s lines and drops their coming turns', async () => {
    const g = await startGameWhere(false, 5)
    const { others } = await g.secret()
    const leaver = others.find((p) => p !== g.host)!
    // Draw until the leaver has made their first line.
    while (!(await g.snap(g.host)).lines.some((l: any) => l.player_id === leaver)) {
      await g.draw(await g.drawer())
    }
    const before = await g.state()
    const next = before.turns[before.turn_no - 1]
    await t.call(leaver, 'leave_room', g.roomId)
    const after = await g.state()
    expect(after.turns[after.turn_no - 1]).toBe(next)
    expect(after.turns.slice(after.turn_no - 1)).not.toContain(leaver)
    expect(after.color_ids).toEqual(before.color_ids)
    expect(after.player_ids).not.toContain(leaver)
    await g.drawAll()
    expect((await g.snap(g.host)).lines.filter((l: any) => l.player_id === leaver)).toHaveLength(1)
  })

  it('moves on when the player whose turn it is leaves', async () => {
    const g = await startGameWhere(false, 5)
    const { imposter } = await g.secret()
    while ([g.host, imposter].includes(await g.drawer())) await g.draw(await g.drawer())
    const leaver = await g.drawer()
    const { turn_no, turns } = await g.state()
    await t.call(leaver, 'leave_room', g.roomId)
    expect(await g.drawer()).toBe(turns[turn_no])
  })

  it('starts the vote when the last player to draw leaves', async () => {
    let g = await startGameWhere(false)
    for (;;) {
      const { turns } = await g.state()
      const last = turns.at(-1)
      if (last !== (await g.secret()).imposter && last !== g.host) break
      g = await startGameWhere(false)
    }
    const { turns } = await g.state()
    for (let i = 0; i < turns.length - 1; i++) await g.draw(await g.drawer())
    await t.call(turns.at(-1), 'leave_room', g.roomId)
    expect((await g.state()).phase).toBe('voting')
  })

  it('counts the votes when the last missing voter leaves', async () => {
    const g = await startGameWhere(false, 5)
    const { imposter, others } = await g.secret()
    const slow = others.find((p) => p !== g.host)!
    await g.drawAll()
    for (const p of [...others, imposter].filter((p) => p !== slow)) {
      await g.vote(p, p === imposter ? others.find((o) => o !== slow)! : imposter)
    }
    await t.call(slow, 'leave_room', g.roomId)
    expect((await g.state()).phase).toBe('guessing')
  })

  it('ends the game below three players', async () => {
    const g = await startGame(3)
    await t.call(g.users[2]!, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({ phase: 'game_over', outcome: 'cancelled' })
  })

  it('only counts without voters who are offline', async () => {
    const g = await startGame()
    const [, b, c, d] = g.users as [string, string, string, string]
    await g.drawAll()
    await g.vote(g.host, b)
    await g.vote(b, c)
    await expect(g.act(g.host, 'close_voting')).rejects.toThrow('players_still_here')
    await g.goOffline([c, d])
    await g.act(g.host, 'close_voting')
    expect((await g.state()).vote_no).toBe(2)
  })

  it('only skips the guess of an imposter who is offline', async () => {
    const g = await startGameWhere(false)
    const { imposter } = await g.secret()
    await g.catchImposter()
    await expect(g.act(g.host, 'skip_guess')).rejects.toThrow('players_still_here')
    await g.goOffline([imposter])
    await g.act(g.host, 'skip_guess')
    expect((await g.state()).outcome).toBe('caught_missed')
  })
})

describe('draw words', () => {
  it('match the latest migration: unique, Swiss-spelled, several per category', async () => {
    const { DRAW_WORDS_DE } = await import('../../src/games/mal-imposter/words.de')
    const { rows } = await t.db.query<{ word: string; category: string }>(
      'select word, category from private.mal_imposter_words',
    )
    const expected = Object.entries(DRAW_WORDS_DE).flatMap(([category, words]) =>
      words.map((word) => `${category}|${word}`),
    )
    expect(rows.map((r) => `${r.category}|${r.word}`).sort()).toEqual(expected.sort())
    for (const words of Object.values(DRAW_WORDS_DE)) expect(words.length).toBeGreaterThanOrEqual(12)
    expect(JSON.stringify(DRAW_WORDS_DE)).not.toContain('ß')
  })
})
