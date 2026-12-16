import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { DividerProps } from './types'

export function desktop(k: Surface, p: DividerProps) {
  const { rule, divider } = k.tokens.size
  const height = p.height ?? divider
  return Shape(k, { id: p.id, width: rule, height, alt: '', markup: `<rect width="${rule}" height="${height}" fill="${k.tokens.ink.borderStrong}"/>` })
}
