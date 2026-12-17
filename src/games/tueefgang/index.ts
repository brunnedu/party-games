import type { GameDefinition } from '../../core/game'
import { tueefgangApi } from './api'
import { TueefgangLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'
import { TueefgangGame } from './TueefgangGame'

export const tueefgang: GameDefinition = {
  id: 'tueefgang',
  name: s.name,
  description: s.description,
  Logo: TueefgangLogo,
  color: '#cfe6ea',
  minPlayers: 2,
  maxPlayers: 2,
  playersLabel: s.playersLabel,
  rules,
  start: tueefgangApi.start,
  View: TueefgangGame,
}
