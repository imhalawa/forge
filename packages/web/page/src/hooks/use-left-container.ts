import { useEffect, useRef } from 'react'

import type { Contributions } from '../domain/contributions'
import { containerAfter, shownContainer, TASKS } from '../domain/left-pane'
import { useKept } from './use-kept'

export const useLeftContainer = (current: string, { ribbon, containers }: Contributions, owned?: string) => {
  const [kept, keep] = useKept('ribbon-container', TASKS)
  const left = ribbon.find(item => item.page === current)?.left

  const previous = useRef(current)

  useEffect(() => {
    if (previous.current !== current || left) keep(containerAfter(current, kept, ribbon))
    previous.current = current
  }, [current, left])

  const shown = owned ?? shownContainer(kept, containers)
  return { shown, container: containers.find(one => one.key === shown), keep }
}
