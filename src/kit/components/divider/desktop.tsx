import { Shape } from '../../primitives/shape'
import { rule } from '../../shared/rule'
import type { Surface } from '../../surface'
import type { DividerProps } from './types'

export function desktop(k: Surface, p: DividerProps) {
  const { rule: thickness, divider } = k.tokens.size
  if (p.direction === 'horizontal') return rule(k, p.id, k.tokens.ink.borderStrong)
  const height = p.height ?? divider
  return Shape(k, { id: p.id, width: thickness, height, alt: '', markup: `<rect width="${thickness}" height="${height}" fill="${k.tokens.ink.borderStrong}"/>` })
}
