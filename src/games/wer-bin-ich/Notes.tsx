// A private notepad for the questions asked so far. It stays on this phone.
import { useState } from 'react'
import { load, save } from '../../core/storage'
import { s } from './strings.de'

const ANSWERS = ['yes', 'no', 'partly'] as const
type Answer = (typeof ANSWERS)[number]
interface Note {
  question: string
  answer: Answer
}

function read(name: string, round: string): Note[] {
  try {
    const stored = JSON.parse(load(name)) as { round: string; notes: Note[] }
    return stored.round === round ? stored.notes : []
  } catch {
    return []
  }
}

/** Mount with a new key per round. */
export function Notes({ roomId, round }: { roomId: string; round: string }) {
  const name = `werbinich-notes:${roomId}`
  const [notes, setNotes] = useState(() => read(name, round))
  const [question, setQuestion] = useState('')

  function keep(next: Note[]) {
    setNotes(next)
    save(name, JSON.stringify({ round, notes: next }))
  }

  function add(answer: Answer) {
    if (!question.trim()) return
    keep([...notes, { question: question.trim(), answer }])
    setQuestion('')
  }

  return (
    <section className="card stack">
      <h2>{s.notes}</h2>
      <p className="muted">{s.notesHelp}</p>
      {notes.length > 0 && (
        <ul className="wbi-notes">
          {notes.map((note, i) => (
            <li key={i}>
              <span className={`wbi-answer ${note.answer}`}>{s[note.answer]}</span>
              <span className="wbi-question">{note.question}</span>
              <button
                type="button"
                className="link-button"
                aria-label={s.removeNote(note.question)}
                onClick={() => keep(notes.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        value={question}
        maxLength={120}
        placeholder={s.question}
        aria-label={s.question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <div className="row">
        {ANSWERS.map((answer) => (
          <button
            key={answer}
            type="button"
            className="button secondary"
            disabled={!question.trim()}
            onClick={() => add(answer)}
          >
            {s[answer]}
          </button>
        ))}
      </div>
    </section>
  )
}
