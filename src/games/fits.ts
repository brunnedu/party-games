import type { GameDefinition } from '../core/game'

/** Whether a group of this many people can play it. */
export function fitsGroup(game: GameDefinition, people: number): boolean {
  const [min, max] = game.people ?? [game.minPlayers, game.maxPlayers]
  return people >= min && people <= max
}
