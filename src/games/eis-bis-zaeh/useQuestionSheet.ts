import { useLocation, useNavigate } from 'react-router-dom'

/** An open question list is a step in the browser's history, so "back" closes it. */
export function useQuestionSheet() {
  const navigate = useNavigate()
  const location = useLocation()
  return {
    isOpen: Boolean((location.state as { questions?: boolean } | null)?.questions),
    open: () => void navigate(location, { state: { questions: true } }),
    close: () => void navigate(-1),
  }
}
