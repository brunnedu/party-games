import type { GameDefinition } from '../../core/game'
import { pimalApi } from './api'
import { PimalLobbySettings } from './LobbySettings'
import { PimalLogo } from './Logo'
import { PimalGame } from './PimalGame'
import { rules } from './rules.de'
import { s } from './strings.de'

export const piMalDuume: GameDefinition = {
  id: 'pi-mal-duume',
  name: s.name,
  description: s.description,
  Logo: PimalLogo,
  color: '#a8d8c4',
  minPlayers: 3,
  maxPlayers: 10,
  rejoin: 'between-rounds',
  rules,
  start: pimalApi.start,
  LobbySettings: PimalLobbySettings,
  View: PimalGame,
}
