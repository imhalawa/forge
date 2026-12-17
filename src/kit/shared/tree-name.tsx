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

/** The key's text: dim, or bold in the caller's role. */
const keyText = (k: Surface, p: TreeRowProps) => {
  const role = p.ref!.role
  return <k.Text key={`ref-text:${p.id}`} color={k.tokens.color[role ?? 'muted']} {...(role && { bold: true })}>{p.ref!.text}</k.Text>
}

/** The work-item key as a link, to sit inside the title's text so the key and the name wrap as one line. A terminal key with `onOpen` is a button, which is not text, so it keeps its own place before the name (see `refButton`). */
export function refInline(k: Surface, p: TreeRowProps) {
  return p.ref && !(p.ref.onOpen && !k.can.draw) && <k.Link key={`ref:${p.id}`} href={p.ref.href}>{keyText(k, p)}</k.Link>
}

/** A terminal key with `onOpen`: a button that calls it with the href. */
export function refButton(k: Surface, p: TreeRowProps) {
  if (!p.ref?.onOpen || k.can.draw) return null
  const { href, onOpen } = p.ref
  // The host Button takes no colour prop, only Text children, so a role colours a Text inside it; without one it stays dim.
  return p.ref.role
    ? <k.Button key={`ref:${p.id}`} plain label={p.ref.text} onPress={() => onOpen(href)}><k.Text color={k.tokens.color[p.ref.role]}>{p.ref.text}</k.Text></k.Button>
    : <k.Button key={`ref:${p.id}`} plain dimColor label={p.ref.text} onPress={() => onOpen(href)} />
}
