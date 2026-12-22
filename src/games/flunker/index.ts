import type { GameDefinition } from '../../core/game'
import { flunkerApi } from './api'
import { FlunkerGame } from './FlunkerGame'
import { FlunkerLobbySettings } from './LobbySettings'
import { FlunkerLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'

export const flunker: GameDefinition = {
  id: 'flunker',
  name: s.name,
  description: s.description,
  Logo: FlunkerLogo,
  color: '#f2c14e',
  minPlayers: 3,
  maxPlayers: 12,
  rejoin: 'between-rounds',
  rules,
  start: flunkerApi.start,
  LobbySettings: FlunkerLobbySettings,
  View: FlunkerGame,
}
