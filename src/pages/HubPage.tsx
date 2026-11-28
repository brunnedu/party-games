import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ChestLogo } from '../core/ui/ChestLogo'
import { Page } from '../core/ui/components'
import { t } from '../core/strings.de'
import { GAME_GROUPS } from '../games/registry'

export function HubPage() {
  return (
    <Page home={false}>
      <h1 className="hub-logo">
        <ChestLogo label={t.appName} />
      </h1>
      <p className="muted center">{t.tagline}</p>
      {GAME_GROUPS.map((group) => (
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
