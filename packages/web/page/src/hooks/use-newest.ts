import { useEffect, useRef } from 'react'

import { canScroll } from '../domain/scroll-room'

export const useNewest = (amount: number) => {
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const element = list.current
    if (!element) return
    element.scrollTop = element.scrollHeight
    const keep = (event: WheelEvent) => {
      if (canScroll(element, event.deltaY)) event.stopPropagation()
    }
    element.addEventListener('wheel', keep, { passive: true })
    return () => element.removeEventListener('wheel', keep)
  }, [amount])
  return list
}
