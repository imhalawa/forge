import { useEffect } from 'react'

import { useShared } from './use-kept'

export type ReviewLayout = 'page' | 'full' | 'zen'

export const useReviewLayout = (isReviewing: boolean) => {
  const [wanted, setWanted] = useShared<ReviewLayout>('review-layout', 'page')

  useEffect(() => {
    if (!isReviewing) setWanted('page')
  }, [isReviewing, setWanted])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTyping = (event.target as Element).closest('textarea, input') !== null
      if (event.key === 'Escape' && !isTyping && !event.defaultPrevented) setWanted('page')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [setWanted])

  const toggle = (next: ReviewLayout) => setWanted(wanted === next ? 'page' : next)
  return { layout: isReviewing ? wanted : ('page' as const), toggle }
}
