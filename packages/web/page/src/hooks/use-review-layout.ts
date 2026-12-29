import { useEffect } from 'react'

import { useAnyKey } from './use-any-key'
import { useShared } from './use-kept'
import { PAGE_LAYOUT } from './use-shell'

export type ReviewLayout = 'page' | 'full' | 'zen'

export const useReviewLayout = (isReviewing: boolean) => {
  const [wanted, setWanted] = useShared<ReviewLayout>(PAGE_LAYOUT, 'page')

  useEffect(() => {
    if (!isReviewing) setWanted('page')
  }, [isReviewing, setWanted])

  useAnyKey(event => {
    const isTyping = (event.target as Element).closest('textarea, input') !== null
    if (event.key === 'Escape' && !isTyping && !event.defaultPrevented) setWanted('page')
  })

  const toggle = (next: ReviewLayout) => setWanted(wanted === next ? 'page' : next)
  return { layout: isReviewing ? wanted : ('page' as const), toggle }
}
