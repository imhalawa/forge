import { useEffect, useState } from 'react'

import type { Route } from '../domain/place'

const decoded = (text: string | undefined): string | undefined => (text ? decodeURIComponent(text) : undefined)

export const toTop = (): void => {
  scrollTo(0, 0)
  document.querySelector('.pane')?.scrollTo(0, 0)
}

export const useRoute = (): Route => {
  const [hash, setHash] = useState(location.hash)

  useEffect(() => {
    const listen = () => {
      setHash(location.hash)
      toTop()
    }
    addEventListener('hashchange', listen)
    return () => removeEventListener('hashchange', listen)
  }, [])

  const [, page, name, item] = hash.split('/')
  return { page: page || 'home', name: decoded(name), item: decoded(item) }
}
