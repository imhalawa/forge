import { Shape } from '../../primitives/shape'
import { rule } from '../../shared/rule'
import type { Surface } from '../../surface'
import type { DividerProps } from './types'

export function desktop(k: Surface, p: DividerProps) {
  const { rule: thickness, divider } = k.tokens.size
  const ink = p.tone === 'dim' ? k.tokens.ink.border : k.tokens.ink.borderStrong
  const dashed = p.variant === 'dashed'
  if (p.direction === 'horizontal') return rule(k, p.id, ink, dashed)
  const height = p.height ?? divider
  const markup = dashed
    ? `<line x1="${thickness / 2}" y1="0" x2="${thickness / 2}" y2="${height}" stroke="${ink}" stroke-width="${thickness}" stroke-dasharray="3 3"/>`
    : `<rect width="${thickness}" height="${height}" fill="${ink}"/>`
  return Shape(k, { id: p.id, width: thickness, height, alt: '', markup })
}
