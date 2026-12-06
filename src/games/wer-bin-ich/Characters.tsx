// The other players with their characters; give or change one where allowed.
import { useState, type FormEvent } from 'react'
import type { Player } from '../../core/room/api'
import { Avatar } from '../../core/ui/Avatar'
import type { Entry } from './api'
import { s } from './strings.de'

export function Characters({
  players,
  entries,
  nameOf,
  canChange,
  busy,
  onSet,
  onRemove,
}: {
  /** Everyone but yourself. */
  players: Player[]
  entries: Entry[]
  nameOf: (id: string) => string
  /** Only before the questions start; giving a missing one is always possible. */
  canChange: boolean
  busy: boolean
  onSet: (playerId: string, character: string, before: string | null) => Promise<boolean>
  onRemove: (playerId: string) => void
}) {
  const [editing, setEditing] = useState<{ id: string; before: string | null }>()
  const [text, setText] = useState('')

  function open(id: string, before: string | null) {
    setEditing({ id, before })
    setText(before ?? '')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!editing || !text.trim()) return
    if (await onSet(editing.id, text, editing.before)) setEditing(undefined)
  }

  return (
    <ul className="wbi-list">
      {players.map((p) => {
        const entry = entries.find((x) => x.player_id === p.user_id)
        return (
          <li key={p.user_id}>
            <Avatar player={p} small />
            <div className="wbi-who">
              <span className="muted">{p.name}</span>
              {entry ? (
                <strong className="wbi-character">{entry.character}</strong>
              ) : (
                <span className="muted">{s.noCharacter}</span>
              )}
              {entry && canChange && <small className="muted">{s.by(nameOf(entry.author_id))}</small>}
              {entry?.outcome && (
                <span className="tag">{entry.outcome === 'solved' ? s.solved : s.gaveUp}</span>
              )}
            </div>
            {editing?.id === p.user_id ? (
              <form className="wbi-form" onSubmit={(e) => void submit(e)}>
                <input
                  autoFocus
                  value={text}
                  maxLength={60}
                  aria-label={s.characterFor(p.name)}
                  placeholder={s.characterFor(p.name)}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="row">
                  <button type="button" className="button secondary" onClick={() => setEditing(undefined)}>
                    {s.cancel}
                  </button>
                  <button className="button" disabled={busy || !text.trim()}>
                    {s.save}
                  </button>
                </div>
              </form>
            ) : (
              <div className="wbi-actions">
                {!entry && (
                  <button type="button" className="button secondary" onClick={() => open(p.user_id, null)}>
                    {s.give}
                  </button>
                )}
                {entry && canChange && (
                  <>
                    <button type="button" className="link-button" onClick={() => open(p.user_id, entry.character)}>
                      {s.edit}
                    </button>
                    <button type="button" className="link-button" disabled={busy} onClick={() => onRemove(p.user_id)}>
                      {s.remove}
                    </button>
                  </>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
