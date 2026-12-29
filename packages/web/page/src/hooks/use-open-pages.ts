import { useEffect } from 'react'

import { type OpenPage, pageAfterClosing, tabbed, withoutPage, withPage } from '../domain/open-pages'
import { useKept } from './use-kept'
import { useToldTitle } from './use-told-title'

export const useOpenPages = (current: OpenPage | undefined) => {
  const [kept, setPages] = useKept<OpenPage[]>('open-pages', [])
  const pages = tabbed(kept)
  const { hash, icon, titleKey } = current ?? {}
  const told = useToldTitle(titleKey, '')
  const title = titleKey ? told : current?.title

  useEffect(() => {
    if (hash && title && icon) setPages(withPage(pages, { hash, title, icon, titleKey }))
  }, [hash, title, icon])

  const close = (closed: string) => {
    if (closed === hash) location.hash = pageAfterClosing(pages, closed)
    setPages(withoutPage(pages, closed))
  }
  return { pages, close }
}
