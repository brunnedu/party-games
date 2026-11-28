// Favourite questions, remembered in this browser only. Nobody else sees them.
import { useState } from 'react'
import { load, save } from '../../core/storage'

const KEY = 'zaeh:favorites'

export function useFavorites() {
  const [favorites, setFavorites] = useState(
    () => new Set(load(KEY).split(',').filter(Boolean)),
  )

  function toggle(id: string) {
    const next = new Set(favorites)
    if (!next.delete(id)) next.add(id)
    setFavorites(next)
    save(KEY, [...next].join(','))
  }

  return { favorites, toggle }
}
