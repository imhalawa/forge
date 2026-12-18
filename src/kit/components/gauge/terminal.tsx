import { gaugeOf, GAUGE_COLS } from '../../shared/gauge'
import type { Surface } from '../../surface'
import type { GaugeProps } from './types'

export function terminal(k: Surface, p: GaugeProps) {
  const g = gaugeOf(p)
  if ((p.shape ?? 'dial') === 'dial') {
    return (
      <k.Box key={`gauge:${p.id}`} flexDirection="row" columnGap={1} flexShrink={0}>
        <k.Text color={k.tokens.color[g.role]}>{'○◔◑◕●'[Math.round(g.fill * 4)]}</k.Text>
        <k.Text color={g.over ? k.tokens.color.danger : undefined}>{g.text}</k.Text>
      </k.Box>
    )
  }
  const cols = p.cols ?? GAUGE_COLS
  const filled = Math.round(g.fill * cols)
  const tick = Math.min(cols - 1, Math.round(g.tick * cols))
  const cells = Array.from({ length: cols }, (_, i) => (i === tick ? '┃' : i < filled ? '█' : '░'))
  const role = g.role
  return (
    <k.Box key={`gauge:${p.id}`} flexDirection="row" columnGap={1} flexShrink={0}>
      <k.Text color={k.tokens.color[role]}>{cells.join('')}</k.Text>
      <k.Text color={g.over ? k.tokens.color.danger : undefined}>{g.text}</k.Text>
    </k.Box>
  )
}
