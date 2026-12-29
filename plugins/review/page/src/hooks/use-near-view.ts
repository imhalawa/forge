import { useEffect, useRef, useState } from 'react'

const AHEAD = '200% 0px'

const scrollerOf = (element: Element): Element | null => {
  const box = element.closest('.review-code')
  return box && getComputedStyle(box).overflowY === 'auto' ? box : null
}

export const useNearView = () => {
  const element = useRef<HTMLElement>(null)
  const [wasNear, setWasNear] = useState(false)

  useEffect(() => {
    const watcher = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setWasNear(true)
    }, { root: scrollerOf(element.current!), rootMargin: AHEAD })
    watcher.observe(element.current!)
    return () => watcher.disconnect()
  }, [])

  return { element, wasNear }
}
