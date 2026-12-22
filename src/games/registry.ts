import type { GameDefinition } from '../core/game'
import { decodo } from './decodo'
import { dito } from './dito'
import { doppelagent } from './doppelagent'
import { eisBisZaeh } from './eis-bis-zaeh'
import { extremeActivity } from './extreme-activity'
import { flunker } from './flunker'
import { gschmackssach } from './gschmackssach'
import { gspaengschtli } from './gspaengschtli'
import { imposter } from './imposter'
import { justOne } from './just-one'
import { liarsDice } from './liars-dice'
import { malImposter } from './mal-imposter'
import { piMalDuume } from './pi-mal-duume'
import { quizbrett } from './quizbrett'
import { schlossknacker } from './schlossknacker'
import { tueefgang } from './tueefgang'
import { werwolf } from './werwolf'
import { walter } from './walter'
import { wavelength } from './wavelength'
import { werBinIch } from './wer-bin-ich'

/** The sections of the start screen, in the order they are shown. */
export const GAME_GROUPS = [
  { id: 'warmUp', games: [wavelength, piMalDuume, eisBisZaeh, justOne, dito, werBinIch, schlossknacker] },
  { id: 'bluff', games: [werwolf, flunker, walter, liarsDice, imposter, malImposter] },
  { id: 'teams', games: [quizbrett, extremeActivity, decodo] },
  { id: 'pair', games: [gschmackssach, tueefgang, doppelagent, gspaengschtli] },
] as const

export const GAMES: readonly GameDefinition[] = GAME_GROUPS.flatMap(
  (group): readonly GameDefinition[] => group.games,
)

export function findGame(id: string | undefined) {
  return GAMES.find((g) => g.id === id)
}
