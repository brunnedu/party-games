import type { GameDefinition } from '../../core/game'
import { werwolfApi } from './api'
import { WerwolfLobbySettings } from './LobbySettings'
import { WerwolfLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'
import { WerwolfGame } from './WerwolfGame'

export const werwolf: GameDefinition = {
  id: 'werwolf',
  name: s.name,
  description: s.description,
  Logo: WerwolfLogo,
  color: '#c9cfe6',
  minPlayers: 5,
  maxPlayers: 12,
  playersLabel: s.playersLabel,
  rules,
  start: werwolfApi.start,
  LobbySettings: WerwolfLobbySettings,
  View: WerwolfGame,
}
