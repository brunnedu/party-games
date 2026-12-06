// The builder for one's own name and animal.
import { useEffect, useId, useState, type FormEvent } from 'react'
import {
  BACKGROUNDS,
  CHOICES,
  encodeAvatar,
  randomAvatar,
  type AvatarParts,
} from '../avatar/avatar'
import { drawAnimal } from '../avatar/draw'
import { load, save } from '../storage'
import { t } from '../strings.de'
import { AvatarDrawing } from './Avatar'
import { ErrorMessage } from './components'
import { Sheet } from './Sheet'

const KEYS = Object.keys(CHOICES) as (keyof AvatarParts)[]

export function ProfileSheet({
  name: initialName,
  avatar,
  color,
  locks,
  busy,
  error,
  onSave,
  onClose,
}: {
  name: string
  avatar: AvatarParts
  color: string
  /** Whether a game start will fix these choices. */
  locks: boolean
  busy: boolean
  error: string
  onSave: (name: string, avatar: string) => void
  onClose: () => void
}) {
  const formId = useId()
  // Said once per phone, the first time the builder is open.
  const [hint] = useState(() => locks && !load('profile-hint'))
  useEffect(() => {
    if (hint) save('profile-hint', 'seen')
  }, [hint])
  const [name, setName] = useState(initialName)
  const [parts, setParts] = useState(avatar)

  function step(key: keyof AvatarParts, by: 1 | -1) {
    const list: readonly (string | number)[] = CHOICES[key]
    setParts((now) => {
      const next = list[(list.indexOf(now[key]) + by + list.length) % list.length]
      return { ...now, [key]: next }
    })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave(name.trim(), encodeAvatar(parts))
  }

  return (
    <Sheet
      title={t.profileTitle}
      color={color}
      onClose={onClose}
      footer={
        <>
          <ErrorMessage>{error}</ErrorMessage>
          <button className="button" form={formId} disabled={busy || !name.trim()}>
            {t.save}
          </button>
        </>
      }
    >
      <form id={formId} className="stack" onSubmit={submit}>
        <span className="profile-preview" style={{ background: BACKGROUNDS[parts.bg] }}>
          <AvatarDrawing svg={drawAnimal(parts)} />
        </span>
        <button type="button" className="button secondary profile-random" onClick={() => setParts(randomAvatar())}>
          {t.randomAvatar}
        </button>
        <ul className="profile-parts">
          {KEYS.map((key) => {
            const list: readonly (string | number)[] = CHOICES[key]
            return (
              <li key={key}>
                <span>{t.avatarParts[key]}</span>
                <button
                  type="button"
                  aria-label={t.previousChoice(t.avatarParts[key])}
                  onClick={() => step(key, -1)}
                >
                  ‹
                </button>
                <span className="muted">
                  {list.indexOf(parts[key]) + 1} / {list.length}
                </span>
                <button
                  type="button"
                  aria-label={t.nextChoice(t.avatarParts[key])}
                  onClick={() => step(key, 1)}
                >
                  ›
                </button>
              </li>
            )
          })}
        </ul>
        <label>
          {t.yourName}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoComplete="nickname"
            required
          />
        </label>
        {hint && <p className="muted">{t.profileLocksSoon}</p>}
      </form>
    </Sheet>
  )
}
