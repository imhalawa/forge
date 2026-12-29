import type { KeyboardEvent, PointerEvent } from 'react'

import { PANE_LEAST, PANE_LOWEST, tallestPane, widestPane } from '../domain/pane-width'
import type { Pane } from '../hooks/use-pane'

const KEY_STEP = 16

type Props = { pane: Pane; edge: 'left' | 'right' | 'top'; label: string }

export const PaneDivider = ({ pane, edge, label }: Props) => {
  const isFlat = edge === 'top'
  const grows = edge === 'right' ? 1 : -1
  const [less, more] = isFlat ? ['ArrowDown', 'ArrowUp'] : ['ArrowLeft', 'ArrowRight']
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const handle = event.currentTarget
    const from = isFlat ? event.clientY : event.clientX
    const start = pane.width
    event.preventDefault()
    handle.focus()
    const move = (moved: globalThis.PointerEvent) =>
      pane.resize(start + grows * ((isFlat ? moved.clientY : moved.clientX) - from))
    handle.setPointerCapture(event.pointerId)
    handle.addEventListener('pointermove', move)
    handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true })
  }
  const press = (event: KeyboardEvent) => {
    const step = { [less]: -KEY_STEP, [more]: KEY_STEP }[event.key]
    if (step === undefined) return
    event.preventDefault()
    pane.resize(pane.width + (isFlat ? step : grows * step))
  }
  return (
    <div className="pane-divider" data-edge={edge} role="separator"
      aria-orientation={isFlat ? 'horizontal' : 'vertical'} tabIndex={0}
      aria-label={label} aria-valuenow={pane.width} aria-valuemin={isFlat ? PANE_LOWEST : PANE_LEAST}
      aria-valuemax={isFlat ? tallestPane(innerHeight) : widestPane(innerWidth)}
      title={`${label}: drag, use the arrow keys, or double-click to reset`}
      onPointerDown={drag} onKeyDown={press} onDoubleClick={pane.reset} />
  )
}
