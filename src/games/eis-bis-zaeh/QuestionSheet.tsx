// All questions of the chosen decks, sliding up over the room. Anyone can browse
// at any time. Between rounds, picking one makes you captain.
import { useEffect, useId, useRef, useState } from 'react'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { questionsFor, randomQuestion, type DeckChoice, type Question } from './questions'
import { s } from './strings.de'
import { useFavorites } from './useFavorites'
import './eis-bis-zaeh.css'

// Taps right after opening are ignored, so that a double tap on the button that
// opened the sheet doesn't hit something in it.
const TAP_GUARD_MS = 350

export function QuestionSheet({
  decks,
  played,
  onClose,
  onPick,
  busy = false,
  error = '',
  running,
}: {
  decks: DeckChoice
  played: readonly string[]
  onClose: () => void
  /**
   * Left out while nobody can become captain. Resolves to true if it worked; the
   * sheet then closes itself, so that it can't go back in history twice.
   */
  onPick?: (question: Question) => Promise<boolean>
  busy?: boolean
  error?: string
  /** Name of the captain while someone else's round is running. */
  running?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const openedAt = useRef(0)
  // Closing goes one step back in history, which must happen only once.
  const closing = useRef(false)
  const id = useId()
  const { favorites, toggle } = useFavorites()
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string>()
  const [drawn, setDrawn] = useState<string>()

  useEffect(() => {
    const element = dialog.current!
    openedAt.current = performance.now()
    element.showModal()
    element.focus()
    return () => element.close()
  }, [])

  const settled = () => performance.now() - openedAt.current >= TAP_GUARD_MS

  function close() {
    if (closing.current) return
    closing.current = true
    onClose()
  }
  const tapClose = () => {
    if (settled()) close()
  }

  const pool = questionsFor(decks)
  const playedIds = new Set(played)
  const needle = search.trim().toLocaleLowerCase('de-CH')
  const matches = pool.filter(
    (q) =>
      (!onlyFavorites || favorites.has(q.id)) &&
      (!needle || `${q.text} ${q.from} ${q.to}`.toLocaleLowerCase('de-CH').includes(needle)),
  )
  const drawnQuestion = matches.find((q) => q.id === drawn)

  function draw() {
    const next = randomQuestion(matches, playedIds, drawn)
    setDrawn(next?.id)
    setSelected(next?.id)
    list.current?.scrollTo({ top: 0 })
  }

  function item(q: Question) {
    const open = selected === q.id
    const favorite = favorites.has(q.id)
    const adult = decks === 'mixed' && q.deck === 'adult'
    return (
      <li key={q.id} className={open ? 'question open' : 'question'}>
        <button
          type="button"
          className="question-text"
          aria-expanded={onPick ? open : undefined}
          onClick={() => setSelected(open ? undefined : q.id)}
        >
          <span>{q.text}</span>
          <span className="muted question-scale">
            1 {q.from} → 10 {q.to}
          </span>
          {(playedIds.has(q.id) || adult) && (
            <span className="question-tags">
              {adult && <span className="tag">{s.adultTag}</span>}
              {playedIds.has(q.id) && <span className="tag">✓ {s.played}</span>}
            </span>
          )}
        </button>
        <button
          type="button"
          className="favorite"
          aria-pressed={favorite}
          aria-label={favorite ? s.removeFavorite : s.addFavorite}
          onClick={() => toggle(q.id)}
        >
          {favorite ? '★' : '☆'}
        </button>
        {open && onPick && (
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              if (settled()) {
                void onPick(q).then((picked) => {
                  if (picked) close()
                })
              }
            }}
          >
            {s.iAmCaptain}
          </button>
        )}
      </li>
    )
  }

  return (
    <dialog
      ref={dialog}
      className="rules-sheet question-sheet"
      tabIndex={-1}
      aria-labelledby={id}
      // Escape.
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      // In case the browser closes it on its own.
      onClose={(e) => {
        if (!e.currentTarget.open) close()
      }}
      // The content fills the dialog, so only the backdrop hits the element itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) tapClose()
      }}
    >
      <div className="rules-head">
        <h2 id={id}>{s.questions}</h2>
        <button type="button" className="rules-close" aria-label={t.close} onClick={tapClose}>
          ✕
        </button>
      </div>
      <div className="question-tools">
        {running && (
          <div className="banner center">
            <strong>{s.roundRunning(running)}</strong>
            <button type="button" className="button secondary" onClick={tapClose}>
              {s.backToRound}
            </button>
          </div>
        )}
        <div className="tabs" role="group">
          <button type="button" aria-pressed={!onlyFavorites} onClick={() => setOnlyFavorites(false)}>
            {s.all}
          </button>
          <button type="button" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(true)}>
            {s.favorites(pool.filter((q) => favorites.has(q.id)).length)}
          </button>
        </div>
        <input
          type="search"
          aria-label={s.search}
          placeholder={s.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="button secondary" disabled={!matches.length} onClick={draw}>
          {s.random}
        </button>
        <ErrorMessage>{error}</ErrorMessage>
      </div>
      <div className="rules-body" ref={list}>
        {drawnQuestion && <ul className="question-list drawn">{item(drawnQuestion)}</ul>}
        {matches.length === 0 ? (
          <p className="muted center">
            {onlyFavorites && !needle ? s.noFavorites : s.noMatches}
          </p>
        ) : (
          <ul className="question-list">
            {matches.filter((q) => q !== drawnQuestion).map(item)}
          </ul>
        )}
      </div>
    </dialog>
  )
}
