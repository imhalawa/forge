import { spacer } from './spacer'
import { Icon } from '../primitives/icon'
import type { Surface } from '../surface'
import type { TreeRowProps } from '../components/tree-row/types'

export function nameTail(k: Surface, p: TreeRowProps, px?: { gap: number; chip: number }) {
  const { color, space } = k.tokens
  const lead = (id: string) => px && spacer(k, `tail-gap:${id}`, px.gap)
  return [
    p.count !== undefined && (px
      ? <k.Box key={`count:${p.id}`} flexDirection="row" alignItems="center">{lead(`count:${p.id}`)}<k.Text color={color.muted}>{p.count}</k.Text></k.Box>
      : k.can.draw ? <k.Text key={`count:${p.id}`} color={color.muted}>{p.count}</k.Text>
        : <k.Box key={`count:${p.id}`} flexShrink={0}><k.Text color={color.muted}>{p.count}</k.Text></k.Box>),
    ...(p.counts ?? []).map((c, i) => (
      <k.Box key={`chip:${p.id}:${i}`} flexDirection="row" alignItems="center" columnGap={px ? 0 : k.can.draw ? space.insetX : space.gap} flexShrink={0}>
        {lead(`chip:${p.id}:${i}`)}
        {Icon(k, { id: `chip-icon:${p.id}:${i}`, name: c.icon, alt: c.alt ?? c.icon, role: c.role, glyph: c.glyph })}
        {px && spacer(k, `chip-gap:${p.id}:${i}`, px.chip)}
        <k.Text color={color.muted}>{c.text}</k.Text>
      </k.Box>
    )),
  ]
}

export const keyText = (k: Surface, p: TreeRowProps, key = `ref-text:${p.id}`) => {
  const role = p.ref!.role
  const strong = p.refEmphasis === 'strong'
  return <k.Text key={key} underline={!!p.ref!.onOpen} color={k.tokens.color[strong ? 'text' : role ?? 'muted']} {...(strong ? (k.can.draw ? { weight: 'medium' } : { bold: true }) : role && (k.can.draw ? { weight: 'medium' } : { bold: true }))}>{p.ref!.text}</k.Text>
}

export function refInline(k: Surface, p: TreeRowProps) {
  return p.ref && !(p.ref.onOpen && !k.can.draw) && <k.Link key={`ref:${p.id}`} href={p.ref.href}>{keyText(k, p)}</k.Link>
}

export function refButton(k: Surface, p: TreeRowProps) {
  if (!p.ref?.onOpen || k.can.draw) return null
  const { href, onOpen } = p.ref
  // The host Button takes only Text children, so a role colours a Text inside it.
  return p.ref.role
    ? <k.Button key={`ref:${p.id}`} plain label={p.ref.text} onPress={() => onOpen(href)}><k.Text underline color={k.tokens.color[p.ref.role]}>{p.ref.text}</k.Text></k.Button>
    : <k.Button key={`ref:${p.id}`} plain dimColor label={p.ref.text} onPress={() => onOpen(href)}><k.Text underline>{p.ref.text}</k.Text></k.Button>
}

export function refColumn(k: Surface, p: TreeRowProps, node: any) {
  if (!node || !p.refWidth) return node
  return <k.Box key={`ref-column:${p.id}`} width={p.refWidth} flexShrink={0} flexDirection="row" justifyContent="flex-end">{node}</k.Box>
}
