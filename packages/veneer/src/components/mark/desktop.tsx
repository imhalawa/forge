import { SHAPES } from '../../marks/shapes'
import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import { columns, FOOTPRINT, placed, STATES } from '../../shared/mark'
import type { MarkProps } from './types'

export function desktop(k: Surface, p: MarkProps) {
  const { ink, type } = k.tokens
  const state = STATES[p.state ?? 'running']
  const shape = SHAPES[p.shape]
  const dash = state.dash ?? ('dash' in shape ? shape.dash : undefined)
  const stroke = ink[state.role]
  const group = `<g stroke="${stroke}" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}>${shape.markup}</g>`
  const cross = state.cross ? `<path d="M28 16L36 24M36 16L28 24" stroke="${stroke}" stroke-width="1" fill="none"/>` : ''
  const alt = p.alt ?? `${p.label ?? p.shape.replaceAll('-', ' ')}${p.state && p.state !== 'running' ? `, ${p.state}` : ''}`
  if (p.compact) {
    return (
      <k.Box key={`mark:${p.id}`} flexDirection="column" alignItems="center" width={p.width ?? FOOTPRINT.cols} flexShrink={0} {...placed(p.at)}>
        {Shape(k, { id: `mark:${p.id}`, width: 40, height: 28, alt, markup: group + cross })}
        {p.label && <k.Text {...type.caption} wrap="wrap">{p.label}</k.Text>}
      </k.Box>
    )
  }
  return (
    <k.Box key={`mark:${p.id}`} flexDirection="column" alignItems="center" width={columns(p.label, p.width)} flexShrink={0} {...placed(p.at)}>
      <k.Box width={FOOTPRINT.cols} height={FOOTPRINT.rows} alignItems="center" justifyContent="center">
        {Shape(k, { id: `mark:${p.id}`, width: 40, height: 28, alt, markup: group + cross })}
      </k.Box>
      {p.label && <k.Text {...type.caption} wrap="truncate-end">{p.label}</k.Text>}
    </k.Box>
  )
}
