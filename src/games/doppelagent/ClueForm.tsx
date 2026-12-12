import { useState } from 'react'
import { s } from './strings.de'

/** For a typed clue. One that is said aloud needs nothing here. */
export function ClueForm({
  busy,
  onTyped,
  partner,
}: {
  busy: boolean
  onTyped: (word: string, number: number) => void
  partner: string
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
      <p className="muted">{s.spokenHelp(partner)}</p>
    </form>
  )
}
