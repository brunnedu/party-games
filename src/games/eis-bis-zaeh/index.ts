import type { GameDefinition } from '../../core/game'
import { zaehApi } from './api'
import { ZaehLobbySettings } from './LobbySettings'
import { ZaehLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'
import { ZaehGame } from './ZaehGame'

export const eisBisZaeh: GameDefinition = {
  id: 'eis-bis-zaeh',
  name: s.name,
  description: s.description,
  Logo: ZaehLogo,
  color: '#c8aee3',
  minPlayers: 3,
  maxPlayers: 10,
  rejoin: 'between-rounds',
  rules,
  start: zaehApi.start,
  LobbySettings: ZaehLobbySettings,
  View: ZaehGame,
}
