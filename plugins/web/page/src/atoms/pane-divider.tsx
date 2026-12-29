import type { KeyboardEvent, PointerEvent } from 'react'

import { PANE_LEAST, widestPane } from '../domain/pane-width'
import type { Pane } from '../hooks/use-pane'

const KEY_STEP = 16

export const PaneDivider = ({ pane, edge, label }: { pane: Pane; edge: 'left' | 'right'; label: string }) => {
  const grows = edge === 'right' ? 1 : -1
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const handle = event.currentTarget
    const from = event.clientX
    const start = pane.width
    event.preventDefault()
    handle.focus()
    const move = (moved: globalThis.PointerEvent) => pane.resize(start + grows * (moved.clientX - from))
    handle.setPointerCapture(event.pointerId)
    handle.addEventListener('pointermove', move)
    handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true })
  }
  const press = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[event.key]
    if (by === undefined) return
    event.preventDefault()
    pane.resize(pane.width + grows * by)
  }
  return (
    <div className="pane-divider" data-edge={edge} role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={label} aria-valuenow={pane.width} aria-valuemin={PANE_LEAST} aria-valuemax={widestPane(innerWidth)}
      title={`${label}: drag, use the arrow keys, or double-click to reset`}
      onPointerDown={drag} onKeyDown={press} onDoubleClick={pane.reset} />
  )
}
