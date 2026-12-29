import { useLayoutEffect, useRef, useState } from 'react'

import { resized } from '../domain/section-state'
import type { PaneSize } from './use-pane'
import type { Sections } from './use-section-state'

const HEADER = 32

export const useSectionSizes = (sections: Sections) => {
  const elements = useRef(new Map<string, HTMLElement>())
  const [heights, setHeights] = useState<Record<string, number>>({})

  useLayoutEffect(() => {
    const next = Object.fromEntries(sections.shown.map(key =>
      [key, Math.round(elements.current.get(key)?.offsetHeight ?? HEADER)]))
    if (JSON.stringify(next) !== JSON.stringify(heights)) setHeights(next)
  })

  const keep = (key: string) => (element: HTMLElement | null) => {
    if (element) elements.current.set(key, element)
    else elements.current.delete(key)
  }

  const edgeAbove = (key: string): PaneSize | undefined => {
    const open = sections.shown.filter(sections.isOpen)
    const at = open.indexOf(key) - 1
    const above = open[at]
    if (above === undefined) return undefined
    const now = open.map(one => heights[one] ?? HEADER)
    const height = heights[key] ?? HEADER
    return {
      width: height,
      least: HEADER,
      widest: (heights[above] ?? HEADER) + height - HEADER,
      resize: next => {
        const sizes = resized(now, at, height - next, HEADER)
        sections.size({ [above]: sizes[at]!, [key]: sizes[at + 1]! })
      },
      reset: () => sections.unsize([above, key]),
    }
  }

  return { keep, edgeAbove }
}
