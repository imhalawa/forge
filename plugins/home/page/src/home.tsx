import { Link } from '@fluentui/react-components'
import { Empty, type ViewProps } from '@imhalawa/forge-web/ui'
import { useLayoutEffect, useRef } from 'react'

import { allOf, placed, stepped } from './domain/arrangement'
import { WidgetCell } from './molecules/widget-cell'

const NO_ORDER: string[] = []
const NO_WIDTHS: Record<string, 1 | 2> = {}

const Home = ({ shell }: ViewProps) => {
  const widgets = shell.useWidgets()
  const [order, setOrder] = shell.useKept('order', NO_ORDER)
  const [widths, setWidths] = shell.useKept('widths', NO_WIDTHS)
  const grid = useRef<HTMLDivElement>(null)
  const moved = useRef<string>(undefined)
  const all = allOf(order, widgets.map(({ id }) => id))
  const drawn = all.flatMap(id => widgets.find(widget => widget.id === id) ?? [])

  useLayoutEffect(() => {
    if (!moved.current) return
    grid.current?.querySelector<HTMLElement>(`[data-widget="${moved.current}"] [data-handle]`)?.focus()
    moved.current = undefined
  }, [order])

  const step = (id: string, by: -1 | 1) => {
    const cells = [...grid.current!.querySelectorAll<HTMLElement>('[data-widget]')]
    const shown = cells.filter(cell => cell.offsetParent !== null).map(cell => cell.dataset.widget!)
    moved.current = id
    setOrder(stepped(all, shown, id, by))
  }

  return (
    <main className="home">
      <h1 className="sr-only">Home</h1>
      <div className="home-grid" ref={grid}>
        {drawn.map(widget => (
          <WidgetCell key={widget.id} shell={shell} widget={widget} width={widths[widget.id] ?? widget.size}
            onStep={by => step(widget.id, by)} onDrop={dragged => setOrder(placed(all, dragged, widget.id))}
            onWidth={width => setWidths({ ...widths, [widget.id]: width })} />
        ))}
      </div>
      {widgets.every(({ id }) => id.startsWith('home:')) && (
        <Empty title="No plugin adds a widget"><Link href="#/plugins">Open Plugins</Link></Empty>
      )}
    </main>
  )
}

export default Home
