import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { TopListProps } from './types'

const BAR = 96

export function desktop(k: Surface, p: TopListProps) {
  const { ink, color, type } = k.tokens
  const max = Math.max(...p.items.map(i => i.value), 1)
  const rows = p.items.map(item => {
    const len = Math.max(1, Math.round((BAR * item.value) / max))
    const markup = `<path d="M0.5 6V12M${Math.max(0, len - 1) + 0.5} 6V12" stroke="${ink.accent}" stroke-width="1" shape-rendering="crispEdges"/><path d="M0 9.5H${len}" stroke="${ink.accent}" stroke-width="1" shape-rendering="crispEdges"/>`
    return (
      <k.Box key={`row:${p.id}:${item.name}`} flexDirection="row" columnGap={1} alignItems="center">
        <k.Box width={11} flexShrink={0}><k.Text {...type.caption} color={color.text} wrap="truncate-end">{item.name}</k.Text></k.Box>
        {Shape(k, { id: `top:${p.id}:${item.name}`, width: BAR, height: 18, alt: p.alt ?? `${item.name}, ${item.value}${p.unit ? ` ${p.unit}` : ''}`, markup })}
        <k.Box width={5} flexShrink={0} justifyContent="flex-end"><k.Text {...type.caption} color={color.text}>{String(item.value)}</k.Text></k.Box>
      </k.Box>
    )
  })
  return (
    <k.Box key={`top:${p.id}`} flexDirection="column" width={29} flexShrink={0}>
      <k.Box flexDirection="row" justifyContent="space-between">
        <k.Text {...type.caption} color={color.text}>{p.title}</k.Text>
        <k.Text {...type.caption} color={color.muted}>{`top ${p.items.length}`}</k.Text>
      </k.Box>
      {rows}
    </k.Box>
  )
}
