import type { Room } from '../../core/room/api'
import type { Actions, Snapshot } from './api'

/** What the screens of one phase get. */
export interface ViewProps {
  room: Room
  snapshot: Snapshot
  actions: Actions
  userId: string
  isHost: boolean
  busy: boolean
  /** Runs one action; its error shows at the bottom of the game. */
  act: (action: () => Promise<unknown>) => void
  nameOf: (id: string) => string
}
