import type { GameDefinition } from '../../core/game'
import { quizbrettApi } from './api'
import { QuizbrettLobbySettings } from './LobbySettings'
import { QuizbrettLogo } from './Logo'
import { QuizbrettGame } from './QuizbrettGame'
import { rules } from './rules.de'
import { s } from './strings.de'

export const quizbrett: GameDefinition = {
  id: 'quizbrett',
  name: s.name,
  description: s.description,
  Logo: QuizbrettLogo,
  color: '#aebde0',
  minPlayers: 3,
  maxPlayers: 12,
  playersLabel: s.playersLabel,
  rejoin: 'anytime',
  rules,
  start: quizbrettApi.start,
  LobbySettings: QuizbrettLobbySettings,
  View: QuizbrettGame,
}
