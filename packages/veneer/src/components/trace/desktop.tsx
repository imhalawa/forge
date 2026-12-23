import { Shape } from '../../primitives/shape'
import { press } from '../../shared/press'
import { kindOf, mark, ROLE } from '../../shared/trace'
import type { Surface } from '../../surface'
import type { TraceProps } from './types'

const GUTTER = { cols: 2, w: 16, h: 18 }

function message(k: Surface, p: TraceProps, e: TraceProps['entries'][number]) {
  const text = <k.Text key={`text:${e.id}`} underline={!!e.href} color={kindOf(e) === 'failure' ? k.tokens.color.danger : undefined} wrap="truncate-end">{e.text}</k.Text>
  if (!e.href) return text
  if (e.onOpen) return press(k, `open:${p.id}:${e.id}`, { label: e.text, onPress: () => e.onOpen!(e.href!) }, text, { flexGrow: 1 })
  return <k.Link key={`link:${e.id}`} href={e.href}>{text}</k.Link>
}

export function desktop(k: Surface, p: TraceProps) {
  const { ink, color, type } = k.tokens
  const last = p.entries.length - 1
  const deltas = p.entries.some(e => e.delta)
  const gutter = (e: TraceProps['entries'][number], i: number) => {
    const kind = kindOf(e)
    const stroke = ink[ROLE[kind]]
    const cx = GUTTER.w / 2
    const ring = e.n !== undefined && kind !== 'warning'
    const clear = ring ? 7 : kind === 'warning' ? 5 : 3
    const rail = [i > 0 && `M${cx + 0.5} 0V${9 - clear}`, i < last && `M${cx + 0.5} ${9 + clear}V${GUTTER.h}`].filter(Boolean).join('')
    const line = rail && `<path d="${rail}" stroke="${ink.borderStrong}"/>`
    const dot = ring ? `<circle cx="${cx}" cy="9" r="7" stroke="${stroke}" fill="none"/>` : kind === 'warning' ? '' : `<circle cx="${cx}" cy="9" r="3" stroke="${stroke}" fill="none"/>`
    return (
      <k.Box key={`gutter:${e.id}`} width={GUTTER.cols} height={1} flexShrink={0} position="relative" alignItems="center" justifyContent="center">
        {Shape(k, { id: `trace:${p.id}:${e.id}`, width: GUTTER.w, height: GUTTER.h, alt: '', markup: `<g stroke-width="1" fill="none">${line}${dot}</g>`, at: { left: 0, top: 0 } })}
        {(ring || kind === 'warning') && <k.Text color={color[ROLE[kind]]}>{mark(e)}</k.Text>}
      </k.Box>
    )
  }
  return (
    <k.Box key={`trace:${p.id}`} flexDirection="column">
      {p.entries.map((e, i) => (
        <k.Box key={`trace:${p.id}:${e.id}`} flexDirection="row" columnGap={1} alignItems="center">
          <k.Box width={p.timeWidth ?? 12} flexShrink={0}><k.Text {...type.meta}>{e.time}</k.Text></k.Box>
          {gutter(e, i)}
          <k.Box flexGrow={1}>{message(k, p, e)}</k.Box>
          {e.source && <k.Box width={p.sourceWidth ?? 12} flexShrink={0}><k.Text {...type.meta} wrap="truncate-end">{e.source}</k.Text></k.Box>}
          {deltas && <k.Box width={8} flexShrink={0} justifyContent="flex-end"><k.Text {...type.meta}>{e.delta}</k.Text></k.Box>}
        </k.Box>
      ))}
    </k.Box>
  )
}
