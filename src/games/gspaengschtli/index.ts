import type { GameDefinition } from '../../core/game'
import { gspaengschtliApi } from './api'
import { GspaengschtliGame } from './GspaengschtliGame'
import { GspaengschtliLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'

export const gspaengschtli: GameDefinition = {
  id: 'gspaengschtli',
  name: s.name,
  description: s.description,
  Logo: GspaengschtliLogo,
  color: '#bdb8d4',
  minPlayers: 2,
  maxPlayers: 2,
  playersLabel: s.playersLabel,
  rules,
  start: gspaengschtliApi.start,
  View: GspaengschtliGame,
}
