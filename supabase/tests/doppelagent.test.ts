import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, createRoom, type TestDb } from './harness'

let t: TestDb
beforeAll(async () => {
  t = await createDatabase()
}, 60_000)

type Mark = 'g' | 'a' | 'n'

async function startGame(turns?: number) {
  const room = await createRoom(t, 2, 'doppelagent')
  const { users, roomId } = room
  const [a, b] = users as [string, string]
  if (turns) await t.call(a, 'doppelagent_set_turns', roomId, turns)
  await t.call(a, 'doppelagent_start', roomId)

  const snap = (user: string = a) => t.call(user, 'doppelagent_snapshot', roomId)
  const state = async () => (await snap()).game
  const other = (user: string) => (user === a ? b : a)
  const keyOf = async (user: string): Promise<Mark[]> => (await snap(user)).keys[user]
  const act = async (user: string, fn: string, ...args: unknown[]) =>
    t.call(user, `doppelagent_${fn}`, roomId, (await state()).step, ...args)
  const clue = (user: string, word: string | null = null, number: number | null = null) =>
    act(user, 'clue', word, number)
  const guess = (user: string, position: number) => act(user, 'guess', position)
  const stop = (user: string) => act(user, 'stop')
  const found = async (): Promise<number[]> =>
    (await snap()).guesses.filter((g: any) => g.result === 'g').map((g: any) => g.position)
  /**
   * The positions (1 to 25) that would be judged as `mark` if `guesser` tapped
   * them now. `also` narrows them down by the guesser's own key.
   */
  const positions = async (guesser: string, mark: Mark, also?: (own: Mark) => boolean) => {
    const judging = await keyOf(other(guesser))
    const own = await keyOf(guesser)
    const { guesses } = await snap()
    const taken = new Set([
      ...(await found()),
      ...guesses.filter((g: any) => g.user_id === guesser).map((g: any) => g.position),
    ])
    return judging
      .map((m, i) => ({ m, position: i + 1 }))
      .filter((c) => c.m === mark && !taken.has(c.position))
      .filter((c) => !also || also(own[c.position - 1]!))
      .map((c) => c.position)
  }
  /** A turn that finds nothing: the other one hits a bystander. */
  const wasteTurn = async () => {
    const giver: string = (await state()).giver ?? a
    await clue(giver)
    await guess(other(giver), (await positions(other(giver), 'n'))[0]!)
  }
  return {
    ...room, a, b, snap, state, other, keyOf, act, clue, guess, stop, found, positions, wasteTurn,
  }
}

describe('lobby and start', () => {
  it('needs exactly two players', async () => {
    const one = await createRoom(t, 1, 'doppelagent')
    await expect(t.call(one.users[0]!, 'doppelagent_start', one.roomId)).rejects.toThrow(
      'not_enough_players',
    )
    const two = await createRoom(t, 2, 'doppelagent')
    await expect(t.call(randomUUID(), 'join_room', two.code, 'Dritte')).rejects.toThrow('room_full')
  })

  it('lets only the host choose 9, 10 or 11 turns, with 9 as the default', async () => {
    const { users, roomId } = await createRoom(t, 2, 'doppelagent')
    const [host, guest] = users as [string, string]
    expect(await t.call(host, 'doppelagent_lobby', roomId)).toEqual({ turns: 9 })
    await expect(t.call(guest, 'doppelagent_set_turns', roomId, 11)).rejects.toThrow('not_host')
    await expect(t.call(host, 'doppelagent_set_turns', roomId, 20)).rejects.toThrow(
      'invalid_action',
    )
    await t.call(host, 'doppelagent_set_turns', roomId, 11)
    expect(await t.call(guest, 'doppelagent_lobby', roomId)).toEqual({ turns: 11 })
    await expect(t.call(guest, 'doppelagent_start', roomId)).rejects.toThrow('not_host')
    await t.call(host, 'doppelagent_start', roomId)
    expect((await t.call(host, 'doppelagent_snapshot', roomId)).game).toMatchObject({
      turns: 11,
      turns_left: 11,
    })
  })

  it('deals 25 different words and two keys with the right overlap', async () => {
    for (let round = 0; round < 3; round++) {
      const g = await startGame()
      const { words } = await g.state()
      expect(new Set(words).size).toBe(25)
      const first = await g.keyOf(g.a)
      const second = await g.keyOf(g.b)
      const count: Record<string, number> = {}
      first.forEach((m, i) => {
        const pair = m + second[i]
        count[pair] = (count[pair] ?? 0) + 1
      })
      expect(count).toEqual({ gg: 3, ga: 1, gn: 5, ag: 1, aa: 1, an: 1, ng: 5, na: 1, nn: 7 })
    }
  })
})

describe('secrecy', () => {
  it('shows each player only their own key while the game runs', async () => {
    const g = await startGame()
    for (const user of [g.a, g.b]) {
      expect(Object.keys((await g.snap(user)).keys)).toEqual([user])
      expect(await t.as(user, 'select user_id from public.doppelagent_keys where room_id = $1', [
        g.roomId,
      ])).toEqual([{ user_id: user }])
    }
  })

  it('shows both keys once the game is over', async () => {
    const g = await startGame()
    await g.clue(g.a)
    await g.guess(g.b, (await g.positions(g.b, 'a'))[0]!)
    expect(Object.keys((await g.snap(g.b)).keys).sort()).toEqual([g.a, g.b].sort())
  })

  it('shows nothing to outsiders', async () => {
    const g = await startGame()
    const stranger = randomUUID()
    expect(await g.snap(stranger)).toBeFalsy()
    expect(await t.as(stranger, 'select * from public.doppelagent_keys')).toEqual([])
    await expect(t.call(stranger, 'doppelagent_clue', g.roomId, 0)).rejects.toThrow('not_in_room')
  })
})

describe('clues', () => {
  it('lets either player start, and then only the one whose clue it is', async () => {
    const g = await startGame()
    expect((await g.state()).giver).toBeNull()
    await g.clue(g.b, 'Xyzzy', 2)
    expect(await g.state()).toMatchObject({ phase: 'guess', giver: g.b })
    await expect(g.clue(g.a)).rejects.toThrow('wrong_phase')
    await g.guess(g.a, (await g.positions(g.a, 'n'))[0]!)
    expect(await g.state()).toMatchObject({ phase: 'clue', giver: g.a, turns_left: 8 })
    await expect(g.clue(g.b)).rejects.toThrow('wrong_role')
  })

  it('stores typed clues, and marks spoken ones by leaving them empty', async () => {
    const g = await startGame()
    await g.clue(g.a, '  Xyzzy  ', 0)
    await g.guess(g.b, (await g.positions(g.b, 'n'))[0]!)
    await g.clue(g.b)
    expect((await g.snap()).clues).toEqual([
      { turn_no: 1, giver: g.a, word: 'Xyzzy', number: 0 },
      { turn_no: 2, giver: g.b, word: null, number: null },
    ])
  })

  it('refuses several words, a missing number and words on the board', async () => {
    const g = await startGame()
    await t.db.query(
      `update public.doppelagent_games
       set words = array['Kühlschrank', 'Ei'] ||
         array(select 'Zzz' || i from generate_series(3, 25) i)
       where room_id = $1`,
      [g.roomId],
    )
    await expect(g.clue(g.a, 'zwei Wörter', 1)).rejects.toThrow('doppelagent_one_word')
    await expect(g.clue(g.a, '   ', 1)).rejects.toThrow('doppelagent_one_word')
    await expect(g.clue(g.a, 'x'.repeat(31), 1)).rejects.toThrow('doppelagent_one_word')
    await expect(g.clue(g.a, 'Xyzzy', null)).rejects.toThrow('doppelagent_no_number')
    await expect(g.clue(g.a, 'Xyzzy', 10)).rejects.toThrow('doppelagent_no_number')
    await expect(g.clue(g.a, null, 2)).rejects.toThrow('invalid_action')
    for (const word of ['kühlschrank', 'Schrank', 'Kühlschranktür', 'ei']) {
      await expect(g.clue(g.a, word, 1)).rejects.toThrow('doppelagent_word_on_board')
    }
  })

  it('allows a word once it is out of play, and short words inside others', async () => {
    const g = await startGame()
    const position = (await g.positions(g.b, 'g'))[0]!
    await g.clue(g.a)
    await g.guess(g.b, position)
    await g.stop(g.b)
    // A made-up board, so that no random word gets in the way.
    await t.db.query(
      `update public.doppelagent_games set words = (
         select array_agg(case when i = $2 then 'Kühlschrank'
                               when i = $2 % 25 + 1 then 'Ei'
                               else 'Zzz' || i end order by i)
         from generate_series(1, 25) i)
       where room_id = $1`,
      [g.roomId, position],
    )
    // "Ei" is in it, and "Kühlschrank" is found.
    await g.clue(g.b, 'Kühlschrankeis', 1)
    expect((await g.state()).phase).toBe('guess')
  })
})

describe('guessing', () => {
  it('judges a guess by the key of the clue-giver, not the own one', async () => {
    const g = await startGame()
    await g.clue(g.a)
    // Green for the clue-giver, an assassin on the guesser's own key.
    const [position] = await g.positions(g.b, 'g', (own) => own === 'a')
    await g.guess(g.b, position!)
    expect((await g.snap()).guesses).toEqual([
      { seq: 1, turn_no: 1, user_id: g.b, position, result: 'g' },
    ])
    expect(await g.state()).toMatchObject({ phase: 'guess', turns_left: 9 })
  })

  it('does not let the clue-giver guess', async () => {
    const g = await startGame()
    await g.clue(g.a)
    await expect(g.guess(g.a, 1)).rejects.toThrow('wrong_role')
    await expect(g.stop(g.a)).rejects.toThrow('wrong_role')
  })

  it('needs one guess before stopping, and stopping costs the turn', async () => {
    const g = await startGame()
    await g.clue(g.a)
    await expect(g.stop(g.b)).rejects.toThrow('doppelagent_guess_first')
    await g.guess(g.b, (await g.positions(g.b, 'g'))[0]!)
    await g.stop(g.b)
    expect(await g.state()).toMatchObject({ phase: 'clue', giver: g.b, turns_left: 8 })
  })

  it('refuses found words, repeated words and stale taps', async () => {
    const g = await startGame()
    await g.clue(g.a)
    const [green] = await g.positions(g.b, 'g')
    const { step } = await g.state()
    await g.guess(g.b, green!)
    await expect(t.call(g.b, 'doppelagent_guess', g.roomId, step, green)).rejects.toThrow(
      'wrong_phase',
    )
    await expect(g.guess(g.b, green!)).rejects.toThrow('invalid_action')
    await expect(g.guess(g.b, 26)).rejects.toThrow('invalid_action')
  })

  it('keeps a bystander in play for the other player', async () => {
    const g = await startGame()
    await g.clue(g.a)
    // A bystander for b that a still needs to guess.
    const [position] = await g.positions(g.b, 'n', (own) => own === 'g')
    await g.guess(g.b, position!)
    await g.clue(g.b)
    await g.guess(g.a, position!)
    expect(await g.found()).toEqual([position])
  })

  it('loses at once on an assassin', async () => {
    const g = await startGame()
    await g.clue(g.a)
    await g.guess(g.b, (await g.positions(g.b, 'a'))[0]!)
    expect(await g.state()).toMatchObject({
      phase: 'game_over',
      outcome: { won: false, reason: 'assassin' },
    })
    expect((await g.snap()).game.phase).toBe('game_over')
  })
})

describe('a clue said aloud', () => {
  it('needs no tap: the first guess stands for it', async () => {
    const g = await startGame()
    // Nobody has given a clue yet: b guesses, so it was a's.
    await g.guess(g.b, (await g.positions(g.b, 'g'))[0]!)
    expect(await g.state()).toMatchObject({ phase: 'guess', giver: g.a, turns_left: 9 })
    expect((await g.snap()).clues).toEqual([{ turn_no: 1, giver: g.a, word: null, number: null }])
    await g.stop(g.b)

    // Now it is b's clue, so only a may guess.
    await expect(g.guess(g.b, (await g.positions(g.b, 'g'))[0]!)).rejects.toThrow('wrong_role')
    await g.guess(g.a, (await g.positions(g.a, 'n'))[0]!)
    expect(await g.state()).toMatchObject({ phase: 'clue', giver: g.a, turns_left: 7 })
    expect((await g.snap()).clues).toHaveLength(2)
  })

  it('leaves nothing behind when the guess is refused', async () => {
    const g = await startGame()
    await expect(g.guess(g.b, 26)).rejects.toThrow('invalid_action')
    expect(await g.state()).toMatchObject({ phase: 'clue', giver: null })
    expect((await g.snap()).clues).toEqual([])
  })
})

describe('the end', () => {
  /** Finds every green word on the key of `giver`, in one turn. */
  async function clearKey(g: Awaited<ReturnType<typeof startGame>>, giver: string) {
    await g.clue(giver)
    for (const position of await g.positions(g.other(giver), 'g')) {
      await g.guess(g.other(giver), position)
    }
  }

  it('is won once all 15 green words are found', async () => {
    const g = await startGame()
    await clearKey(g, g.a)
    // Nothing is left on a's key: the turn ended by itself, and a gives no more clues.
    expect(await g.state()).toMatchObject({
      phase: 'clue',
      giver: g.b,
      turns_left: 8,
      done: [true, false],
    })
    await clearKey(g, g.b)
    expect(await g.state()).toMatchObject({
      phase: 'game_over',
      outcome: { won: true, reason: 'all_found' },
    })
    expect(await g.found()).toHaveLength(15)
  })

  it('leaves the clues to one player once the other has none to give', async () => {
    const g = await startGame()
    await clearKey(g, g.a)
    await g.wasteTurn()
    expect(await g.state()).toMatchObject({ phase: 'clue', giver: g.b })
    await expect(g.clue(g.a)).rejects.toThrow('wrong_role')
  })

  it('goes to sudden death after the last turn, where only green saves', async () => {
    const g = await startGame()
    for (let i = 0; i < 9; i++) await g.wasteTurn()
    expect(await g.state()).toMatchObject({ phase: 'sudden_death', turns_left: 0, giver: null })
    await expect(g.clue(g.a)).rejects.toThrow('wrong_phase')
    await expect(g.stop(g.b)).rejects.toThrow('wrong_phase')

    // Both may guess, in any order.
    await g.guess(g.a, (await g.positions(g.a, 'g'))[0]!)
    await g.guess(g.a, (await g.positions(g.a, 'g'))[0]!)
    await g.guess(g.b, (await g.positions(g.b, 'g'))[0]!)
    expect((await g.state()).phase).toBe('sudden_death')
    expect((await g.snap()).guesses.at(-1).turn_no).toBeNull()
    await g.guess(g.b, (await g.positions(g.b, 'n'))[0]!)
    expect((await g.state()).outcome).toEqual({ won: false, reason: 'sudden_death' })
  })

  it('can be won in sudden death, and only those with words left guess', async () => {
    const g = await startGame()
    await clearKey(g, g.a)
    for (let i = 0; i < 8; i++) await g.wasteTurn()
    expect((await g.state()).phase).toBe('sudden_death')
    // Nothing is left on a's key, so b has nothing to guess.
    await expect(g.guess(g.b, (await g.positions(g.b, 'n'))[0]!)).rejects.toThrow('wrong_role')
    while ((await g.state()).phase === 'sudden_death') {
      await g.guess(g.a, (await g.positions(g.a, 'g'))[0]!)
    }
    expect((await g.state()).outcome).toEqual({ won: true, reason: 'all_found' })
  })

  it('ends when a player leaves', async () => {
    const g = await startGame()
    await t.call(g.b, 'leave_room', g.roomId)
    expect(await g.state()).toMatchObject({
      phase: 'game_over',
      outcome: { won: false, reason: 'left' },
    })
    await expect(t.call(g.a, 'doppelagent_start', g.roomId)).rejects.toThrow('not_enough_players')
  })

  it('can be played again at once, with new words', async () => {
    const g = await startGame(10)
    await expect(t.call(g.a, 'doppelagent_start', g.roomId)).rejects.toThrow('wrong_phase')
    const before = await g.state()
    await g.clue(g.a)
    await g.guess(g.b, (await g.positions(g.b, 'a'))[0]!)
    await t.call(g.a, 'doppelagent_start', g.roomId)
    const after = await g.snap()
    expect(after.game).toMatchObject({ phase: 'clue', turns: 10, turns_left: 10, outcome: null })
    expect(after.game.step).toBeGreaterThan(before.step + 2)
    expect(after.clues).toEqual([])
    expect(after.guesses).toEqual([])
    expect(after.game.words.filter((w: string) => before.words.includes(w))).toEqual([])
  })
})
