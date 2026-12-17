import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { DividerProps } from './types'

export function desktop(k: Surface, p: DividerProps) {
  const { rule, divider, guide } = k.tokens.size
  if (p.direction === 'horizontal') {
    // A line longer than any pane, clipped by a column Box that takes its width from its parent and its height from the 1px drawing (a Box height is in cells, not px).
    return (
      <k.Box key={p.id} flexDirection="column" flexShrink={0} minWidth={0} overflow="hidden">
        <k.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="${guide}" height="${rule}"><rect width="${guide}" height="${rule}" fill="${k.tokens.ink.borderStrong}"/></svg>`} alt="" width={guide} height={rule} />
      </k.Box>
    )
  }
  const height = p.height ?? divider
  return Shape(k, { id: p.id, width: rule, height, alt: '', markup: `<rect width="${rule}" height="${height}" fill="${k.tokens.ink.borderStrong}"/>` })
}
