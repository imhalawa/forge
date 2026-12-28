import { useEffect, useRef, useState } from 'react'

import { type Picked, pickedText, type Rows } from '../domain/picked-text'

export const useDrag = (onPick: (rows: Rows) => void) => {
  const [picking, setPicking] = useState<Rows>()
  const drag = useRef<Rows>(undefined)

  const pick = (next?: Rows) => {
    drag.current = next
    setPicking(next)
  }
  const finish = () => {
    removeEventListener('pointerup', finish)
    const rows = drag.current
    pick(undefined)
    if (rows) onPick(rows)
  }
  const start = (rows: Rows) => {
    pick(rows)
    addEventListener('pointerup', finish)
  }
  const extend = (to: number) => {
    if (drag.current) pick({ ...drag.current, to })
  }

  return { picking, start, extend }
}

export const usePickedText = () => {
  const [picked, setPicked] = useState<Picked>()

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (target.closest('.picked')) return
      setPicked(undefined)
      for (const selecting of document.querySelectorAll<HTMLElement>('[data-selecting]')) {
        if (!selecting.contains(target)) delete selecting.dataset.selecting
      }
    }
    const onUp = (event: PointerEvent) => {
      const isOnCode = (event.target as Element).closest('[data-row]') !== null
      setTimeout(() => setPicked(pickedText(isOnCode ? { x: event.clientX, y: event.clientY } : undefined)))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.shiftKey || event.key === 'Shift') setPicked(pickedText())
    }
    const onScroll = () => setPicked(undefined)
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('keyup', onKeyUp)
    document.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('keyup', onKeyUp)
      document.removeEventListener('scroll', onScroll, true)
    }
  }, [])

  return { picked, clear: () => setPicked(undefined) }
}
