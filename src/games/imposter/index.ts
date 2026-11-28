import type { GameDefinition } from '../../core/game'
import { imposterApi } from './api'
import { ImposterGame } from './ImposterGame'
import { ImposterLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'

export const imposter: GameDefinition = {
  id: 'imposter',
  name: s.name,
  description: s.description,
  Logo: ImposterLogo,
  color: '#c9b3dd',
  minPlayers: 3,
  maxPlayers: 10,
  rejoin: 'between-rounds',
  rules,
  start: imposterApi.start,
  View: ImposterGame,
}
