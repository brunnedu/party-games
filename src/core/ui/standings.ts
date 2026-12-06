// Games with points for each person report them here, so that the room can
// offer the standings at any time.
import { createContext, useContext, useEffect } from 'react'

export type Scores = Record<string, number>

export const StandingsContext = createContext<(scores: Scores | null) => void>(() => {})

/** Pass null while there is nothing to show yet. Only revealed points. */
export function useStandings(scores: Scores | null) {
  const report = useContext(StandingsContext)
  // As text, so that an equal new object doesn't count as a change.
  const key = scores ? JSON.stringify(scores) : ''
  useEffect(() => {
    report(key ? (JSON.parse(key) as Scores) : null)
    return () => report(null)
  }, [report, key])
}
