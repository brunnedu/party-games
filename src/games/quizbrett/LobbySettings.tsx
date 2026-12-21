import { useState } from 'react'
import type { GameViewProps } from '../../core/game'
import { useQuery } from '../../core/room/useQuery'
import { errorText } from '../../core/rpc'
import { t } from '../../core/strings.de'
import { ErrorMessage } from '../../core/ui/components'
import { useConfirm } from '../../core/ui/ConfirmDialog'
import { useAction } from '../../core/ui/useAction'
import { quizbrettApi, type LobbyData, type Team } from './api'
import { EXAMPLE_CONFIG, parseConfig, type Config } from './config'
import { RolePicker } from './RolePicker'
import { s } from './strings.de'
import './quizbrett.css'

/** Roles of the devices, team names, who starts, and the questions. */
export function QuizbrettLobbySettings({ room, players, userId, refresh }: GameViewProps) {
  const query = useQuery(() => quizbrettApi.lobby(room.id), `${room.id}:${room.version}`)
  const { busy, error, run } = useAction(async () => {
    await Promise.all([refresh(), query.refresh()])
  })
  const lobby = query.data
  if (!lobby) {
    return <p className="muted center">{query.error ? errorText(query.error) : t.loading}</p>
  }
  const isHost = room.host_id === userId
  const mine = lobby.roles.find((r) => r.user_id === userId)?.role ?? null
  const canRun = isHost || mine === 'screen' || mine === 'gm'
  const has = (role: string) => lobby.roles.some((r) => r.role === role)
  const missing = [
    !lobby.config && s.needFor.config,
    !has('a') && s.needFor.a,
    !has('b') && s.needFor.b,
    !has('screen') && !has('gm') && s.needFor.screen,
  ].filter(Boolean) as string[]

  return (
    <>
      <section className="card stack">
        <h2>{s.roleTitle}</h2>
        <RolePicker
          roomId={room.id}
          mine={mine}
          roles={lobby.roles}
          players={players}
          names={lobby.names}
          onChanged={() => Promise.all([refresh(), query.refresh()])}
        />
      </section>

      <section className="card stack">
        <h2>{s.teamNames}</h2>
        {([0, 1] as const).map((team) => (
          <label key={team} className="stack">
            <span>{s.teamNameLabel(team)}</span>
            <input
              key={lobby.names[team]}
              type="text"
              defaultValue={lobby.names[team]}
              maxLength={20}
              disabled={busy}
              onBlur={(e) => {
                const name = e.target.value.trim()
                if (name && name !== lobby.names[team]) {
                  void run(() => quizbrettApi.setTeamName(room.id, team, name))
                }
              }}
            />
          </label>
        ))}
        <Starter
          lobby={lobby}
          canRun={canRun}
          busy={busy}
          onPick={(team) => void run(() => quizbrettApi.setStarter(room.id, team))}
        />
      </section>

      <Questions
        lobby={lobby}
        isHost={isHost}
        busy={busy}
        onUse={(config) => run(() => quizbrettApi.setConfig(room.id, config))}
      />

      {missing.length > 0 && (
        <ul className="qb-missing">
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <ErrorMessage>{error}</ErrorMessage>
    </>
  )
}

function Starter({
  lobby,
  canRun,
  busy,
  onPick,
}: {
  lobby: LobbyData
  canRun: boolean
  busy: boolean
  onPick: (team: Team) => void
}) {
  return (
    <div className="stack">
      <h3>{s.starterTitle}</h3>
      <p>
        {lobby.starter === null ? s.starterRandom : s.coinResult(lobby.names[lobby.starter])}
      </p>
      {canRun && (
        <div className="qb-buttons">
          {([0, 1] as const).map((team) => (
            <button
              key={team}
              type="button"
              className="button secondary"
              aria-pressed={lobby.starter === team}
              disabled={busy}
              onClick={() => onPick(team)}
            >
              {lobby.names[team]}
            </button>
          ))}
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => onPick(Math.random() < 0.5 ? 0 : 1)}
          >
            {s.coinFlip}
          </button>
        </div>
      )}
    </div>
  )
}

function Questions({
  lobby,
  isHost,
  busy,
  onUse,
}: {
  lobby: LobbyData
  isHost: boolean
  busy: boolean
  onUse: (config: Config) => Promise<void>
}) {
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const confirm = useConfirm(String(lobby.config?.title))
  const config = lobby.config

  function use() {
    const result = parseConfig(text)
    if (!result.ok) {
      setErrors(result.errors)
      setWarnings([])
      return
    }
    setErrors([])
    setWarnings(result.warnings)
    const apply = async () => {
      await onUse(result.config)
      setText('')
    }
    if (config) {
      confirm.ask(
        { title: s.configReplaceTitle, text: s.configReplaceText, confirmLabel: s.configReplaceYes },
        () => void apply(),
      )
    } else {
      void apply()
    }
  }

  return (
    <section className="card stack">
      <h2>{s.configTitle}</h2>
      <p>
        {config
          ? s.configLoaded(config.title, config.categories.length, config.points.length)
          : s.configNone}
      </p>
      {isHost ? (
        <>
          <p className="muted">{s.configHostHelp}</p>
          <textarea
            className="qb-config"
            rows={6}
            value={text}
            placeholder={s.configPaste}
            aria-label={s.configPaste}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="qb-buttons">
            <label className="button secondary qb-file">
              {s.configFile}
              <input
                type="file"
                accept=".json,application/json,text/plain"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void file.text().then(setText)
                  e.target.value = ''
                }}
              />
            </label>
            <button
              type="button"
              className="button"
              disabled={busy || text.trim() === ''}
              onClick={use}
            >
              {s.configUse}
            </button>
          </div>
          {errors.length > 0 && (
            <div role="alert" className="error">
              <strong>{s.configErrors}</strong>
              <ul>
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="muted">
              <strong>{s.configWarnings}</strong>
              <ul>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          <details>
            <summary>{s.configExample}</summary>
            <pre className="qb-example">{EXAMPLE_CONFIG}</pre>
          </details>
        </>
      ) : (
        <p className="muted">{s.configGuestHelp}</p>
      )}
      {confirm.dialog}
    </section>
  )
}

