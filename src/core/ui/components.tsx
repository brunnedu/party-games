import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../strings.de'
import { ChestIcon } from './ChestLogo'

export function Page({
  title,
  home = true,
  children,
}: {
  title?: ReactNode
  /** The small link to the start screen. The start screen itself shows the big logo instead. */
  home?: boolean
  children: ReactNode
}) {
  return (
    <main className="page">
      {home ? (
        // One row: the chest (back to the start screen) and the title.
        <header className="page-header">
          <Link to="/" className="home-link" aria-label={t.back}>
            <ChestIcon className="home-icon" />
          </Link>
          {title && <h1>{title}</h1>}
        </header>
      ) : (
        title && <h1>{title}</h1>
      )}
      {children}
    </main>
  )
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return children ? (
    <p className="error" role="alert">
      {children}
    </p>
  ) : null
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <Page>
      <div className="card center">
        <p>{children}</p>
        <Link to="/" className="button secondary">
          {t.back}
        </Link>
      </div>
    </Page>
  )
}
