import { Shape } from '../../primitives/shape'
import { gaugeOf, GAUGE_COLS } from '../../shared/gauge'
import type { Surface } from '../../surface'
import type { GaugeProps } from './types'

const BAR_H = 8

export function desktop(k: Surface, p: GaugeProps) {
  const { ink, color, type } = k.tokens
  const g = gaugeOf(p)
  const width = (p.cols ?? GAUGE_COLS) * 8
  const role = g.over ? 'danger' : 'accent'
  const fill = Math.round(g.fill * (width - 2))
  const tick = Math.round(g.tick * (width - 2)) + 1
  const markup = `<rect x="0.5" y="0.5" width="${width - 1}" height="${BAR_H - 1}" stroke="${ink.borderStrong}" fill="none"/>`
    + (fill > 0 ? `<path d="M1 ${BAR_H / 2}H${1 + fill}" stroke="${ink[role]}" stroke-width="${BAR_H - 3}"/>` : '')
    + `<path d="M${tick + 0.5} 0V${BAR_H}" stroke="${ink.danger}" stroke-width="1" stroke-dasharray="2 1" shape-rendering="crispEdges"/>`
  return (
    <k.Box key={`gauge:${p.id}`} flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
      {Shape(k, { id: `gauge:${p.id}`, width, height: BAR_H, alt: p.alt, markup })}
      <k.Text {...type.caption} color={color[g.over ? 'danger' : 'text']}>{g.text}</k.Text>
    </k.Box>
  )
}
