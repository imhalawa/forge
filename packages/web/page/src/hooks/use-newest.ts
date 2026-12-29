import { useEffect, useRef } from 'react'

import { canScroll } from '../domain/scroll-room'

export const useNewest = (amount: number) => {
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const element = list.current
    if (!element) return
    let wasShown = false
    const drawn = new ResizeObserver(() => {
      const isShown = element.clientHeight > 0
      if (isShown && !wasShown) element.scrollTop = element.scrollHeight
      wasShown = isShown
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
