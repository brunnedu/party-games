import type { GameDefinition } from '../../core/game'
import { gschmackssachApi } from './api'
import { GschmackssachGame } from './GschmackssachGame'
import { GschmackssachLobbySettings } from './LobbySettings'
import { GschmackssachLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'

export const gschmackssach: GameDefinition = {
  id: 'gschmackssach',
  name: s.name,
  description: s.description,
  Logo: GschmackssachLogo,
  color: '#f3c9b8',
  minPlayers: 2,
  maxPlayers: 2,
  playersLabel: s.playersLabel,
  rules,
  start: gschmackssachApi.start,
  LobbySettings: GschmackssachLobbySettings,
  View: GschmackssachGame,
}
