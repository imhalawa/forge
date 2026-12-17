import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { LanesProps } from './types'

const CELL = { w: 8, h: 18 }
const RING = 7

export function desktop(k: Surface, p: LanesProps) {
  const { ink, color, type } = k.tokens
  const cols = p.cols ?? 30
  const W = cols * CELL.w
  const H = p.lanes.length * CELL.h
  const points = p.points ?? []
  const cy = (lane: number) => lane * CELL.h + CELL.h / 2
  const guides = p.lanes.map((_, lane) => {
    const holes = [
      ...p.spans.filter(s => s.lane === lane).map(s => [s.from * CELL.w - 2, (s.to + 1) * CELL.w + 2]),
      ...points.filter(q => q.lane === lane).map(q => [q.at * CELL.w + CELL.w - RING - 2, q.at * CELL.w + CELL.w + RING + 2]),
    ].sort((a, b) => a[0]! - b[0]!)
    let x = 0
    const out: string[] = []
    for (const [a, b] of holes) {
      if (a! > x) out.push(`M${x} ${cy(lane) + 0.5}H${a}`)
      x = Math.max(x, b!)
    }
    if (x < W) out.push(`M${x} ${cy(lane) + 0.5}H${W}`)
    return `<path d="${out.join('')}" stroke="${ink.borderStrong}" stroke-dasharray="1 3"/>`
  }).join('')
  const bars = p.spans.flatMap(s => {
    let x0 = s.from * CELL.w
    let x1 = (s.to + 1) * CELL.w
    for (const q of points.filter(q => q.lane === s.lane)) {
      const centre = q.at * CELL.w + CELL.w
      if (centre + RING + 1 <= x0 || centre - RING - 1 >= x1) continue
      if (centre >= (x0 + x1) / 2) x1 = Math.min(x1, centre - RING - 1)
      else x0 = Math.max(x0, centre + RING + 1)
    }
    return x1 - x0 < 4 ? [] : [`<rect x="${x0 + 0.5}" y="${rowTop(s.lane) + 4.5}" width="${x1 - x0 - 1}" height="8" rx="4" stroke="${ink[s.role ?? 'accent']}"/>`]
  }).join('')
  const rings = points.map(q => `<circle cx="${q.at * CELL.w + CELL.w}" cy="${cy(q.lane)}" r="${RING}" stroke="${ink[q.role ?? 'accent']}"/>`).join('')
  const digits = points.map(q => (
    <k.Box key={`lanes:${p.id}:${q.n}`} position="absolute" left={q.at} top={q.lane} width={2} height={1} alignItems="center" justifyContent="center">
      <k.Text color={color[q.role ?? 'accent']}>{String(q.n)}</k.Text>
    </k.Box>
  ))
  return (
    <k.Box key={`lanes:${p.id}`} flexDirection="row" columnGap={1}>
      <k.Box flexDirection="column" width={p.labelWidth ?? 8} flexShrink={0}>
        {p.lanes.map(name => <k.Text key={`lane:${name}`} {...type.meta} wrap="truncate-end">{name}</k.Text>)}
      </k.Box>
      <k.Box position="relative" width={cols} height={p.lanes.length} flexShrink={0}>
        {Shape(k, { id: `lanes:${p.id}`, width: W, height: H, alt: p.alt, markup: `<g stroke-width="1" fill="none">${guides}${bars}${rings}</g>` })}
        {digits}
      </k.Box>
    </k.Box>
  )
}

const rowTop = (n: number) => n * CELL.h
