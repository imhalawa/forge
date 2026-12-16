import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import { toneOf, VENDORS } from '../../vendors'
import { Tag } from '../tag'
import type { VendorProps } from './types'

/** The vendor's icon, its code as the link (never broken across lines), the state as a tone tag, and the title (it wraps) last, so the tag sits in the same place on every row. */
export function desktop(k: Surface, p: VendorProps) {
  const { color, space, type } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="flex-start" columnGap={space.gap} minWidth={0}>
      {Icon(k, { id: `vendor:${p.id}`, name: p.vendor, alt: VENDORS[p.vendor].name })}
      <k.Box key={`code:${p.id}`} flexShrink={0}><k.Button key={`open:${p.id}`} plain onPress={p.onOpen}><k.Text {...type.title} color={color.accent}>{p.code}</k.Text></k.Button></k.Box>
      {p.state && <k.Box key={`state-slot:${p.id}`} height={1} flexShrink={0} flexDirection="column" justifyContent="center">{Tag(k, { id: `state:${p.id}`, text: p.state, tone: toneOf(p.vendor, p.state) })}</k.Box>}
      {p.title && <k.Box key={`title:${p.id}`} flexShrink={1} minWidth={0}><k.Text>{p.title}</k.Text></k.Box>}
    </k.Box>
  )
}
