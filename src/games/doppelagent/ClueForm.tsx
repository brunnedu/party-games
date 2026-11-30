import { useState } from 'react'
import { s } from './strings.de'

/** A clue is either typed, or said aloud and then only marked as given. */
export function ClueForm({
  busy,
  onTyped,
  onSpoken,
}: {
  busy: boolean
  onTyped: (word: string, number: number) => void
  onSpoken: () => void
}) {
  const [word, setWord] = useState('')
  const [number, setNumber] = useState('')
  const ready = word.trim() !== '' && number !== ''

  return (
    <form
      className="doppel-clue-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onTyped(word.trim(), Number(number))
      }}
    >
      <input
        className="doppel-clue-word"
        aria-label={s.clueWord}
        placeholder={s.clueWord}
        value={word}
        maxLength={30}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="send"
        onChange={(e) => setWord(e.target.value)}
      />
      <select
        aria-label={s.numberLabel}
        value={number}
        onChange={(e) => setNumber(e.target.value)}
      >
        <option value="" disabled>
          {s.clueNumber}
        </option>
        {Array.from({ length: 10 }, (_, n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <button type="submit" className="button" disabled={busy || !ready}>
        {s.send}
      </button>
      <p className="muted">{s.spokenHelp}</p>
      <button
        type="button"
        className="button secondary doppel-spoken"
        disabled={busy}
        onClick={onSpoken}
      >
        {s.spoken}
      </button>
    </form>
  )
}
