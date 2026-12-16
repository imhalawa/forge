import { Icon } from '../primitives/icon'
import type { Surface } from '../surface'
import type { TreeRowProps } from '../components/tree-row/types'

/** The dim count and the small count chips that follow a tree row's name. */
export function nameTail(k: Surface, p: TreeRowProps) {
  const { color, space } = k.tokens
  return [
    p.count !== undefined && <k.Text key={`count:${p.id}`} color={color.muted}>{p.count}</k.Text>,
    ...(p.counts ?? []).map((c, i) => (
      <k.Box key={`chip:${p.id}:${i}`} flexDirection="row" alignItems="center" columnGap={k.can.draw ? space.insetX : space.gap} flexShrink={0}>
        {Icon(k, { id: `chip-icon:${p.id}:${i}`, name: c.icon, alt: c.alt ?? c.icon, role: c.role, glyph: c.glyph })}
        <k.Text color={color.muted}>{c.text}</k.Text>
      </k.Box>
    )),
  ]
}

/** The work-item key, dim, as a link. */
export function refLink(k: Surface, p: TreeRowProps) {
  if (p.ref?.onOpen && !k.can.draw) {
    const { href, onOpen } = p.ref
    return <k.Button key={`ref:${p.id}`} plain dimColor label={p.ref.text} onPress={() => onOpen(href)} />
  }
  return p.ref && <k.Link key={`ref:${p.id}`} href={p.ref.href}><k.Text color={k.tokens.color.muted}>{p.ref.text}</k.Text></k.Link>
}
