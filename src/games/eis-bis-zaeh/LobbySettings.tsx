import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { SeatOrder } from '../../core/ui/SeatOrder'
import { useAction } from '../../core/ui/useAction'
import { zaehApi } from './api'
import { DeckPicker } from './DeckPicker'
import { QuestionSheet } from './QuestionSheet'
import { s } from './strings.de'
import { useQuestionSheet } from './useQuestionSheet'

/** The questions, and the seating order, which is the order of the answers. */
export function ZaehLobbySettings({ room, players, userId, refresh }: GameViewProps) {
  const query = useQuery(
    () => zaehApi.lobby(room.id),
    `${room.id}:${room.version}:${players.length}`,
  )
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const sheet = useQuestionSheet()
  const setup = query.data
  if (!setup) {
    return (
      <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
    )
  }
  const isHost = room.host_id === userId

  return (
    <>
      <section className="card stack">
        <DeckPicker
          decks={setup.decks}
          isHost={isHost}
          busy={busy}
          onChange={(decks) => void run(() => zaehApi.setDecks(room.id, decks))}
        />
        <button type="button" className="button secondary" onClick={sheet.open}>
          {s.browse}
        </button>
        <ErrorMessage>{error}</ErrorMessage>
      </section>
      <section className="card stack">
        <SeatOrder
          order={setup.order_ids}
          players={players}
          isHost={isHost}
          busy={busy}
          onChange={(next) => void run(() => zaehApi.setOrder(room.id, next))}
        />
      </section>
      {sheet.isOpen && (
        <QuestionSheet decks={setup.decks} played={setup.played} onClose={sheet.close} />
      )}
    </>
  )
}
