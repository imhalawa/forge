import { useEffect } from 'react'

import type { Contributions } from '../domain/contributions'
import { containerAfter, shownContainer, TASKS } from '../domain/left-pane'
import { useKept } from './use-kept'

export const useLeftContainer = (current: string, { ribbon, containers }: Contributions) => {
  const [kept, keep] = useKept('ribbon-container', TASKS)
  const left = ribbon.find(item => item.page === current)?.left

  useEffect(() => {
    keep(containerAfter(current, kept, ribbon))
  }, [current, left])

  const shown = shownContainer(kept, containers)
  return { shown, container: containers.find(one => one.key === shown), keep }
}
