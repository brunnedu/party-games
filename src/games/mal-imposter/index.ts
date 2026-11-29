import type { GameDefinition } from '../../core/game'
import { malImposterApi } from './api'
import { MalImposterLogo } from './Logo'
import { MalImposterGame } from './MalImposterGame'
import { rules } from './rules.de'
import { s } from './strings.de'

export const malImposter: GameDefinition = {
  id: 'mal-imposter',
  name: s.name,
  description: s.description,
  Logo: MalImposterLogo,
  color: '#a9d3cf',
  minPlayers: 3,
  maxPlayers: 10,
  rejoin: 'between-rounds',
  rules,
  start: malImposterApi.start,
  View: MalImposterGame,
}
