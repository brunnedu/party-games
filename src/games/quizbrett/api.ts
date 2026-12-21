import { rpc } from '../../core/rpc'
import type { Config, QuestionType } from './config'

export type Role = 'screen' | 'gm' | 'a' | 'b'
export type Phase = 'board' | 'question' | 'uncovered' | 'solution' | 'over'
export type Team = 0 | 1

export interface HistoryEntry {
  kind: 'judge' | 'adjust'
  c: number | null
  picker: Team | null
  team: Team | null
  delta: number | [number, number]
}

export interface Question {
  c: number
  r: number
  category: string
  points: number
  type: QuestionType
  text: string
  unit: string | null
  seconds: number
  /** The team that chose the field. */
  picker: Team
  /** Only once the solution is shown, and always for the gamemaster. */
  answer: string | number | null
  tolerance: number | null
  /** Only for the gamemaster. */
  note: string | null
}

export interface Game {
  phase: Phase
  /** Counts every new screen. */
  step: number
  names: [string, string]
  scores: [number, number]
  turn: Team
  /** Finished fields as "category-row". */
  played: string[]
  title: string
  points: number[]
  categories: string[]
  timer: { left_ms: number; running: boolean }
  history: HistoryEntry[]
  question: Question | null
  /** Who has written something, not what. */
  submitted: [boolean, boolean]
  /** Team number to text: your own, or all once uncovered. */
  answers: Record<string, string>
}

export interface DeviceRole {
  user_id: string
  role: Role
}

export interface Snapshot {
  game: Game
  me: { role: Role | null; team: Team | null }
  roles: DeviceRole[]
}

export interface LobbyData {
  config: { title: string; points: number[]; categories: string[] } | null
  names: [string, string]
  starter: Team | null
  roles: DeviceRole[]
}

export const quizbrettApi = {
  lobby: (roomId: string) => rpc<LobbyData | null>('quizbrett_lobby', { p_room_id: roomId }),
  setConfig: (roomId: string, config: Config) =>
    rpc('quizbrett_set_config', { p_room_id: roomId, p_config: config }),
  setStarter: (roomId: string, starter: Team) =>
    rpc('quizbrett_set_starter', { p_room_id: roomId, p_starter: starter }),
  setRole: (roomId: string, role: Role | null) =>
    rpc('quizbrett_set_role', { p_room_id: roomId, p_role: role }),
  setTeamName: (roomId: string, team: Team, name: string) =>
    rpc('quizbrett_set_team_name', { p_room_id: roomId, p_team: team, p_name: name }),
  start: (roomId: string) => rpc('quizbrett_start', { p_room_id: roomId }),
  snapshot: async (roomId: string) => {
    const sent = Date.now()
    const snapshot = await rpc<Snapshot | null>('quizbrett_snapshot', { p_room_id: roomId })
    // The database worked out the time left about half a round trip after we
    // asked; this much has passed since, and a running timer keeps going.
    if (snapshot?.game.timer.running) {
      const { timer } = snapshot.game
      timer.left_ms = Math.max(0, timer.left_ms - (Date.now() - sent) / 2)
    }
    return snapshot
  },
}

/** In-game actions, bound to one room and screen. */
export function stepActions(roomId: string, step: number) {
  const call = (fn: string, args: Record<string, unknown> = {}) =>
    rpc(`quizbrett_${fn}`, { p_room_id: roomId, p_step: step, ...args })
  return {
    pick: (c: number, r: number) => call('pick', { p_c: c, p_r: r }),
    timer: (action: 'start' | 'pause' | 'reset' | 'add') => call('timer', { p_action: action }),
    answer: (team: Team, text: string) => call('answer', { p_team: team, p_text: text }),
    uncover: () => call('uncover'),
    solution: () => call('solution'),
    judge: (deltas: [number, number]) => call('judge', { p_deltas: deltas }),
    cancel: () => call('cancel'),
    adjust: (team: Team, delta: -50 | 50) => call('adjust', { p_team: team, p_delta: delta }),
    undo: () => call('undo'),
    mark: (c: number, r: number, played: boolean) =>
      call('mark', { p_c: c, p_r: r, p_played: played }),
  }
}

export type Actions = ReturnType<typeof stepActions>
