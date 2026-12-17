import { SHAPES } from '../../marks/shapes'
import type { Surface } from '../../surface'
import { columns, FOOTPRINT, placed, STATES } from '../../shared/mark'
import type { MarkProps } from './types'

export function terminal(k: Surface, p: MarkProps) {
  const { color } = k.tokens
  const state = STATES[p.state ?? 'running']
  const tick = state.tick && state.tick !== '┄' ? ` ${state.tick}` : ''
  return (
    <k.Box key={`mark:${p.id}`} flexDirection="column" alignItems="center" width={columns(p.label ? p.label + tick : p.label, p.width)} flexShrink={0} {...placed(p.at)}>
      <k.Box height={FOOTPRINT.rows} flexShrink={0}>
        <k.Text color={color[state.role]} dimColor={p.state === 'optional'}>{SHAPES[p.shape].glyph}</k.Text>
      </k.Box>
      {p.label && <k.Text color={color[state.role]} wrap={p.compact ? 'wrap' : 'truncate-end'}>{p.label + tick}</k.Text>}
    </k.Box>
  )
}
