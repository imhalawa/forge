import { useEffect, useRef } from 'react'

import { canScroll } from '../domain/scroll-room'

export const useNewest = (amount: number) => {
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const element = list.current
    if (!element) return
    const drawn = new ResizeObserver(() => {
      if (!element.clientHeight) return
      element.scrollTop = element.scrollHeight
      drawn.disconnect()
    })
    drawn.observe(element)
    const keep = (event: WheelEvent) => {
      if (canScroll(element, event.deltaY)) event.stopPropagation()
    }
    element.addEventListener('wheel', keep, { passive: true })
    return () => {
      drawn.disconnect()
      element.removeEventListener('wheel', keep)
    }
  }, [amount])
  return list
}
