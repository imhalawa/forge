import { useEffect } from 'react'

import type { Layout } from '../domain/shell'
import { useAnyKey } from './use-any-key'
import { useShared } from './use-kept'
import { PAGE_LAYOUT } from './use-shell'

export const usePageLayout = (isOnPage: boolean): Layout => {
  const [wanted, setWanted] = useShared<Layout>(PAGE_LAYOUT, 'page')

  useEffect(() => {
    if (!isOnPage) setWanted('page')
  }, [isOnPage, setWanted])

  useAnyKey(event => {
    const isTyping = (event.target as Element).closest('textarea, input') !== null
    if (event.key === 'Escape' && !isTyping && !event.defaultPrevented) setWanted('page')
  })

  return isOnPage ? wanted : 'page'
}
