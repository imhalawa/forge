import { useEffect, useSyncExternalStore } from 'react'

import { type OpenPage, pageAfterClosing, tabbed, withoutPage, withPage } from '../domain/open-pages'
import { titles } from '../domain/shell-stores'
import { useKept } from './use-kept'

export const useOpenPages = (current: OpenPage | undefined) => {
  const [kept, setPages] = useKept<OpenPage[]>('open-pages', [])
  const pages = tabbed(kept)
  const { hash, icon, titleKey } = current ?? {}
  const told = useSyncExternalStore(titles.subscribe, () => (titleKey ? titles.get(titleKey) : undefined))
  const title = told ?? current?.title

  useEffect(() => {
    if (hash && title && icon) setPages(withPage(pages, { hash, title, icon, titleKey }))
  }, [hash, title, icon])

  const close = (closed: string) => {
    if (closed === hash) location.hash = pageAfterClosing(pages, closed)
    setPages(withoutPage(pages, closed))
  }
  return { pages, close }
}
