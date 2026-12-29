import { Button, ToggleButton } from '@fluentui/react-components'
import { ArrowAutofitWidthRegular, ReOrderDotsVerticalRegular } from '@fluentui/react-icons'
import { type Shell, type ShownWidget, WidgetFrame } from '@imhalawa/forge-web/ui'
import type { DragEvent, KeyboardEvent } from 'react'

const DRAGGED = 'text/forge-widget'
const STEPS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }

type Props = {
  shell: Shell
  widget: ShownWidget
  width: 1 | 2
  onStep: (by: -1 | 1) => void
  onDrop: (dragged: string) => void
  onWidth: (width: 1 | 2) => void
}

export const WidgetCell = ({ shell, widget: { id, title }, width, onStep, onDrop, onWidth }: Props) => {
  const isWide = width === 2
  const move = (event: KeyboardEvent) => {
    const by = STEPS[event.key]
    if (!by) return
    event.preventDefault()
    onStep(by)
  }
  const over = (event: DragEvent) => {
    if (event.dataTransfer.types.includes(DRAGGED)) event.preventDefault()
  }
  const drop = (event: DragEvent) => {
    const dragged = event.dataTransfer.getData(DRAGGED)
    if (dragged) onDrop(dragged)
  }
  const header = { draggable: true, onDragStart: (event: DragEvent) => event.dataTransfer.setData(DRAGGED, id) }
  const actions = (
    <>
      <Button size="small" appearance="subtle" icon={<ReOrderDotsVerticalRegular />} data-handle
        aria-label={`Move ${title}`} title={`Move ${title}`} onKeyDown={move} />
      <ToggleButton size="small" appearance="subtle" className="home-widen" icon={<ArrowAutofitWidthRegular />}
        checked={isWide} aria-label="Two columns wide" title="Two columns wide"
        onClick={() => onWidth(isWide ? 1 : 2)} />
    </>
  )

  return (
    <div className="home-cell" data-widget={id} data-wide={isWide || undefined} onDragOver={over} onDrop={drop}>
      <WidgetFrame title={title} actions={actions} header={header}>
        <shell.Widget id={id} />
      </WidgetFrame>
    </div>
  )
}
