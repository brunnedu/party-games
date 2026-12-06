import type { GameDefinition } from '../../core/game'
import { werBinIchApi } from './api'
import { WerBinIchLogo } from './Logo'
import { rules } from './rules.de'
import { s } from './strings.de'
import { WerBinIchGame } from './WerBinIchGame'

export const werBinIch: GameDefinition = {
  id: 'wer-bin-ich',
  name: s.name,
  description: s.description,
  Logo: WerBinIchLogo,
  color: '#8fc1de',
  minPlayers: 2,
  maxPlayers: 12,
  rejoin: 'anytime',
  rules,
  start: werBinIchApi.start,
  View: WerBinIchGame,
}
