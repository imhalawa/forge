import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import type { SectionProps } from './types'

/** A container with a 1px outline: a header (icon, title, trailing slot at the end) over its children. */
export function desktop(k: Surface, p: SectionProps) {
  const { color, space, type } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="column" gap={space.insetY} paddingX={space.inset} paddingY={space.insetY} borderStyle="round" borderColor={color.borderStrong}>
      <k.Box key={`head:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.gap}>
        {p.icon && Icon(k, { id: `section:${p.id}`, name: p.icon, alt: '' })}
        <k.Box key={`title:${p.id}`} flexGrow={1} minWidth={0}><k.Text {...type.title}>{p.title}</k.Text></k.Box>
        {p.trailing && <k.Box key={`trailing:${p.id}`} flexShrink={0}>{p.trailing}</k.Box>}
      </k.Box>
      <k.Box key={`body:${p.id}`} flexDirection="column" gap={space.insetY}>{p.children}</k.Box>
    </k.Box>
  )
}
