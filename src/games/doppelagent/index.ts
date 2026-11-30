import type { GameDefinition } from '../../core/game'
import { doppelagentApi } from './api'
import { DoppelagentGame } from './DoppelagentGame'
import { DoppelagentLobbySettings } from './LobbySettings'
import { DoppelagentLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'

export const doppelagent: GameDefinition = {
  id: 'doppelagent',
  name: s.name,
  description: s.description,
  Logo: DoppelagentLogo,
  color: '#b7cbb0',
  minPlayers: 2,
  maxPlayers: 2,
  playersLabel: s.playersLabel,
  rules,
  start: doppelagentApi.start,
  LobbySettings: DoppelagentLobbySettings,
  View: DoppelagentGame,
}
