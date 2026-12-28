import { useEffect, useState } from 'react'

export type ReviewLayout = 'page' | 'full' | 'zen'

export const useReviewLayout = (isReviewing: boolean) => {
  const [wanted, setWanted] = useState<ReviewLayout>('page')

  useEffect(() => {
    if (!isReviewing) setWanted('page')
  }, [isReviewing])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTyping = (event.target as Element).closest('textarea, input') !== null
      if (event.key === 'Escape' && !isTyping && !event.defaultPrevented) setWanted('page')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const toggle = (next: ReviewLayout) => setWanted(before => (before === next ? 'page' : next))
  return { layout: isReviewing ? wanted : ('page' as const), toggle }
}
