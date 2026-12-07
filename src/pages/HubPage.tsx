import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ChestLogo } from '../core/ui/ChestLogo'
import { Page } from '../core/ui/components'
import { t } from '../core/strings.de'
import { fitsGroup } from '../games/fits'
import { GAME_GROUPS } from '../games/registry'

const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
// Kept for this visit only: the next evening is another group.
const KEY = 'party-games:group-size'

function storedSize(): number | null {
  try {
    const size = Number(sessionStorage.getItem(KEY))
    return SIZES.includes(size) ? size : null
  } catch {
    return null
  }
}

export function HubPage() {
  const [size, setSize] = useState(storedSize)

  function choose(next: number | null) {
    setSize(next)
    try {
      sessionStorage.setItem(KEY, String(next ?? ''))
    } catch {
      // Blocked storage: the choice lasts until leaving the page.
    }
  }

  const groups = GAME_GROUPS.map((group) => ({
    id: group.id,
    games: group.games.filter((game) => size === null || fitsGroup(game, size)),
  })).filter((group) => group.games.length > 0)

  return (
    <Page home={false}>
      <h1 className="hub-logo">
        <ChestLogo label={t.appName} />
      </h1>
      <p className="muted center">{t.tagline}</p>
      <label className="group-size muted">
        {t.groupSize}
        <select
          value={size ?? ''}
          onChange={(event) => choose(Number(event.target.value) || null)}
        >
          <option value="">{t.anySize}</option>
          {SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {groups.map((group) => (
        <section key={group.id} className="stack">
          <h2 className="hub-group">{t.groups[group.id]}</h2>
          <ul className="game-grid">
            {group.games.map((game) => (
              <li key={game.id}>
                <Link to={`/${game.id}`} className="card game-card">
                  <span
                    className="game-art"
                    style={{ '--game-color': game.color } as CSSProperties}
                    aria-hidden
                  >
                    <game.Logo />
                  </span>
                  <h3>{game.name}</h3>
                  <p>{game.description}</p>
                  <p className="muted">
                    {game.playersLabel ?? t.players(game.minPlayers, game.maxPlayers)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  )
}
