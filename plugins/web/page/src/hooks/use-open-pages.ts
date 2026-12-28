import { useEffect } from 'react'

import { type OpenPage, pageAfterClosing, withoutPage, withPage } from '../domain/open-pages'
import { useKept } from './use-kept'

export const useOpenPages = (current: OpenPage | undefined) => {
  const [pages, setPages] = useKept<OpenPage[]>('open-pages', [])
  const { hash, title, icon } = current ?? {}

  useEffect(() => {
    if (hash && title && icon) setPages(withPage(pages, { hash, title, icon }))
  }, [hash, title, icon])

  const close = (closed: string) => {
    if (closed === hash) location.hash = pageAfterClosing(pages, closed)
    setPages(withoutPage(pages, closed))
  }
  return { pages, close }
}
