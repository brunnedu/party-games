import type { GameDefinition } from '../../core/game'
import { wavelengthApi } from './api'
import { WavelengthLobbySettings } from './LobbySettings'
import { WavelengthLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'
import { WavelengthGame } from './WavelengthGame'

export const wavelength: GameDefinition = {
  id: 'wavelength',
  name: s.name,
  description: s.description,
  Logo: WavelengthLogo,
  color: '#f2c9a0',
  minPlayers: 2,
  maxPlayers: 10,
  rejoin: 'between-rounds',
  rules,
  start: wavelengthApi.start,
  LobbySettings: WavelengthLobbySettings,
  View: WavelengthGame,
}
