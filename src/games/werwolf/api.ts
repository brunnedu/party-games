import { rpc } from '../../core/rpc'
import type { Role, Settings, SpecialRole } from './roles'

export type Phase =
  | 'reveal'
  | 'night_wolves'
  | 'night_seer'
  | 'night_witch'
  | 'hunter'
  | 'day'
  | 'vote'
  | 'vote_result'
  | 'game_over'

export type Cause = 'wolves' | 'poison' | 'vote' | 'hunter'

export interface DeathEvent {
  id: string
  role: Role
  cause: Cause
}

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  day: number
  /** Who died since the night began, with their roles. */
  events: DeathEvent[]
  hunter_from: 'night' | 'vote' | null
  /** Only these can be voted for, in a runoff. */
  candidates: string[] | null
  runoff: boolean
  vote_outcome: 'eliminated' | 'runoff' | 'nobody' | null
  /** Who voted for whom; only once the result is out. */
  vote_log: Record<string, string>
  /** Who has voted, not for whom. */
  voted: string[]
  winner: 'village' | 'wolves' | null
  left_early: boolean
}

export interface WerwolfPlayer {
  user_id: string
  alive: boolean
  ready: boolean
  /** Only what this player may know: their own, the dead's, the wolves' for a wolf. */
  role: Role | null
}

/** What the database lets *this* player see. */
export interface Snapshot {
  game: Game
  me: { role: Role; alive: boolean; my_vote: string | null } | null
  players: WerwolfPlayer[]
  special: Record<SpecialRole, boolean>
  /** For a living wolf at night: wolf id to the victim they want. */
  wolf_votes: Record<string, string>
  /** For the seer, once they have looked. */
  seer: { target: string; is_wolf: boolean } | null
  /** For the witch at her turn. */
  witch: { victim: string | null; heal_left: boolean; poison_left: boolean } | null
}

export const werwolfApi = {
  lobby: (roomId: string) => rpc<Settings | null>('werwolf_lobby', { p_room_id: roomId }),
  setSettings: (roomId: string, settings: Settings) =>
    rpc('werwolf_set_settings', {
      p_room_id: roomId,
      p_seer: settings.seer,
      p_witch: settings.witch,
      p_hunter: settings.hunter,
    }),
  start: (roomId: string) => rpc('werwolf_start', { p_room_id: roomId }),
  snapshot: (roomId: string) => rpc<Snapshot | null>('werwolf_snapshot', { p_room_id: roomId }),
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`werwolf_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    ready: () => call('ready'),
    wolfVote: (target: string) => call('wolf_vote', { p_target: target }),
    seer: (target: string) => call('seer', { p_target: target }),
    seerDone: () => call('seer_done'),
    witch: (heal: boolean, poison: string | null) =>
      call('witch', { p_heal: heal, p_poison: poison }),
    skip: () => call('skip'),
    hunter: (target: string) => call('hunter', { p_target: target }),
    toVote: () => call('to_vote'),
    vote: (target: string) => call('vote', { p_target: target }),
    next: () => call('next'),
  }
}

export type Actions = ReturnType<typeof stepActions>
