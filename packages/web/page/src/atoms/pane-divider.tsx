import { useMove } from '@react-aria/interactions'
import { useRef, type PointerEvent } from 'react'

import { PANE_LEAST, PANE_LOWEST } from '../domain/pane-width'
import type { PaneSize } from '../hooks/use-pane'

const KEY_STEP = 16

type Props = { pane: PaneSize; edge: 'left' | 'right' | 'top'; label: string }

export const PaneDivider = ({ pane, edge, label }: Props) => {
  const isFlat = edge === 'top'
  const grows = edge === 'right' ? 1 : -1
  const dragged = useRef(0)
  const { moveProps } = useMove({
    onMoveStart: () => {
      dragged.current = pane.width
    },
    onMove: ({ deltaX, deltaY, pointerType }) => {
      const step = pointerType === 'keyboard' ? KEY_STEP : 1
      dragged.current += grows * step * (isFlat ? deltaY : deltaX)
      pane.resize(dragged.current)
    },
  })
  const press = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.focus()
    moveProps.onPointerDown?.(event)
  }
  return (
    <div className="pane-divider" data-edge={edge} role="separator"
      aria-orientation={isFlat ? 'horizontal' : 'vertical'} tabIndex={0}
      aria-label={label} aria-valuenow={pane.width} aria-valuemin={pane.least ?? (isFlat ? PANE_LOWEST : PANE_LEAST)}
      aria-valuemax={pane.widest}
      title={`${label}: drag, use the arrow keys, or double-click to reset`}
      {...moveProps} onPointerDown={press} onDoubleClick={pane.reset} />
  )
}
