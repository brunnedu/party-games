import { useLayoutEffect, useRef } from 'react'
import type { Mark } from './api'
import { s } from './strings.de'
import type { Card } from './table'

const MAX_PX = 17
const MIN_PX = 7

/** One text size for the whole board: the largest at which every word fits. */
function useFittingText(words: string) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const board = ref.current!
    const fit = () => {
      const labels = [...board.querySelectorAll<HTMLElement>('.doppel-word')]
      let size = MAX_PX
      const fits = () =>
        labels.every((l) => l.offsetWidth <= l.parentElement!.clientWidth - 4)
      board.style.setProperty('--word-size', `${size}px`)
      while (size > MIN_PX && !fits()) {
        size -= 0.5
        board.style.setProperty('--word-size', `${size}px`)
      }
    }
    fit()
    // Rotating changes the width; the font may arrive after the first fit.
    const observer = new ResizeObserver(fit)
    observer.observe(board)
    let active = true
    void document.fonts.ready.then(() => active && fit())
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      active = false
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [words])

  return ref
}

export function Board({
  cards,
  shownKey,
  userId,
  selected,
  canPick,
  onPick,
}: {
  cards: Card[]
  /** The key to colour the board with, if any. */
  shownKey: Mark[] | undefined
  userId: string
  selected: number | null
  canPick: (card: Card) => boolean
  onPick: (position: number) => void
}) {
  const ref = useFittingText(cards.map((c) => c.word).join())

  return (
    <div className="doppel-board" ref={ref}>
      {cards.map((card) => {
        const mark = shownKey?.[card.position - 1]
        const both = card.triedBy.length > 1
        const tried =
          card.found || card.triedBy.length === 0
            ? ''
            : both
              ? s.triedBoth
              : card.triedBy[0] === userId
                ? s.triedYou
                : s.triedPartner
        const classes = [
          'doppel-card',
          mark === 'g' && 'key-green',
          mark === 'a' && 'key-assassin',
          // With a key on the board, a found word keeps the key's colour.
          card.found && (mark ? 'found-keyed' : 'found'),
          !card.found && both && !mark && 'closed',
          card.hit && 'hit',
          selected === card.position && 'selected',
        ]
        const spoken = [
          card.word,
          card.found && s.cardState.found,
          (mark === 'g' || mark === 'a') && s.cardState[mark],
          tried,
        ]
        const pickable = canPick(card)
        return (
          <button
            key={card.position}
            type="button"
            className={classes.filter(Boolean).join(' ')}
            aria-label={spoken.filter(Boolean).join(', ')}
            aria-pressed={pickable ? selected === card.position : undefined}
            // Not "disabled": that would fade the word.
            aria-disabled={!pickable}
            onClick={() => pickable && onPick(card.position)}
          >
            <span className="doppel-word">{card.word}</span>
            {tried && <span className="doppel-tried">{tried}</span>}
          </button>
        )
      })}
    </div>
  )
}
