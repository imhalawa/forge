import { useEffect, useRef, useState } from 'react'

const AHEAD = '600px'

export const useNearView = () => {
  const element = useRef<HTMLElement>(null)
  const [wasNear, setWasNear] = useState(false)

  useEffect(() => {
    const watcher = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setWasNear(true)
    }, { rootMargin: AHEAD })
    watcher.observe(element.current!)
    return () => watcher.disconnect()
  }, [])

  return { element, wasNear }
}
