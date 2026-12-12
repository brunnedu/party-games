// What follows from a snapshot, without any screen.
import type { Game, Guess, Snapshot } from './api'

export interface Card {
  /** 1 to 25. */
  position: number
  word: string
  found: boolean
  /** Who hit it as a bystander. With both, it is out of play. */
  triedBy: string[]
  /** The assassin that ended the game. */
  hit: boolean
}

export function cardsOf(game: Game, guesses: Guess[]): Card[] {
  return game.words.map((word, i) => {
    const here = guesses.filter((g) => g.position === i + 1)
    return {
      position: i + 1,
      word,
      found: here.some((g) => g.result === 'g'),
      triedBy: here.filter((g) => g.result === 'n').map((g) => g.user_id),
      hit: here.some((g) => g.result === 'a'),
    }
  })
}

export function seats(game: Game, userId: string) {
  const me = game.player_ids[1] === userId ? 1 : 0
  const other = me === 0 ? 1 : 0
  return { me, other, partnerId: game.player_ids[other]! } as const
}

/** May this player give the next clue? Before the first one, either may. */
export function mayGiveClue(game: Game, userId: string) {
  return (
    game.phase === 'clue' &&
    !game.done[seats(game, userId).me] &&
    (game.giver === null || game.giver === userId)
  )
}

export function mayGuess(game: Game, userId: string) {
  if (game.phase === 'guess') return game.giver !== userId
  // A clue said aloud isn't marked: the other one guesses right away. Before the
  // first clue, that is either of them.
  if (game.phase === 'clue') {
    return game.giver !== userId && !game.done[seats(game, userId).other]
  }
  // In sudden death: as long as the other key has words left.
  return game.phase === 'sudden_death' && !game.done[seats(game, userId).other]
}

/** Whether the own key belongs on the board without asking for it. */
export function isGiving(game: Game, userId: string) {
  return mayGiveClue(game, userId) || (game.phase === 'guess' && game.giver === userId)
}

/** Stopping needs one guess in this turn; it was correct, or the turn would be over. */
export function mayStop({ game, guesses }: Snapshot, userId: string) {
  const turn = game.turns - game.turns_left + 1
  return (
    game.phase === 'guess' &&
    game.giver !== userId &&
    guesses.some((g) => g.user_id === userId && g.turn_no === turn)
  )
}
