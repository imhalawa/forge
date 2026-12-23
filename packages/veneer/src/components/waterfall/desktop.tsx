import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { WaterfallProps } from './types'

const BAR = 96

export function desktop(k: Surface, p: WaterfallProps) {
  const { ink, color, type } = k.tokens
  const total = Math.max(...p.spans.map(s => s.to))
  const rows = p.spans.map(s => {
    const a = Math.round((BAR * s.from) / p.scale)
    const b = Math.max(a + 1, Math.round((BAR * s.to) / p.scale))
    const role = s.failed ? 'danger' : 'accent'
    const markup = `<path d="M${a + 0.5} 6V12M${b - 0.5} 6V12" stroke="${ink[role]}" stroke-width="1" shape-rendering="crispEdges"/><path d="M${a} 9.5H${b}" stroke="${ink[role]}" stroke-width="1" shape-rendering="crispEdges"/>`
    return (
      <k.Box key={`row:${p.id}:${s.name}`} flexDirection="row" columnGap={1} alignItems="center">
        <k.Box width={10} flexShrink={0} paddingLeft={s.depth ?? 0}><k.Text {...type.caption} color={color.text} wrap="truncate-end">{s.name}</k.Text></k.Box>
        {Shape(k, { id: `wf:${p.id}:${s.name}`, width: BAR, height: 18, alt: `${s.name}, ${s.to - s.from} ${p.unit}`, markup })}
        <k.Box width={5} flexShrink={0} justifyContent="flex-end"><k.Text {...type.caption} color={color[s.failed ? 'danger' : 'text']}>{String(s.to - s.from)}</k.Text></k.Box>
      </k.Box>
    )
  })
  return (
    <k.Box key={`wf:${p.id}`} flexDirection="column" width={29} flexShrink={0}>
      <k.Box flexDirection="row" justifyContent="space-between">
        <k.Text {...type.caption} color={color.text}>{p.title}</k.Text>
        <k.Text {...type.caption} color={color[p.failed ? 'danger' : 'muted']}>{`${total} ${p.unit}${p.failed ? ', error' : ''}`}</k.Text>
      </k.Box>
      {rows}
      <k.Box position="relative" height={1}>
        <k.Box position="absolute" left={11}><k.Text {...type.caption} color={color.muted}>0</k.Text></k.Box>
        <k.Box position="absolute" left={11 + BAR / 8 - 4}><k.Text {...type.caption} color={color.muted}>{`${p.scale} ${p.unit}`}</k.Text></k.Box>
      </k.Box>
    </k.Box>
  )
}
