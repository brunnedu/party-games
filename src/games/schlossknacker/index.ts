import type { GameDefinition } from '../../core/game'
import { schlossknackerApi } from './api'
import { SchlossknackerLobbySettings } from './LobbySettings'
import { SchlossknackerLogo } from './Logo'
import { rules } from './rules.de'
import { SchlossknackerGame } from './SchlossknackerGame'
import { s } from './strings.de'

export const schlossknacker: GameDefinition = {
  id: 'schlossknacker',
  name: s.name,
  description: s.description,
  Logo: SchlossknackerLogo,
  color: '#b9d8a8',
  minPlayers: 2,
  maxPlayers: 12,
  rejoin: 'between-rounds',
  rules,
  start: schlossknackerApi.start,
  LobbySettings: SchlossknackerLobbySettings,
  View: SchlossknackerGame,
}
