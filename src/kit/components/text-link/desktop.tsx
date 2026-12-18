import { linkNode } from '../../shared/link'
import type { Surface } from '../../surface'
import type { TextLinkProps } from './types'

export function desktop(k: Surface, p: TextLinkProps) {
  const text = <k.Text key={`text:${p.id}`} underline color={k.tokens.color[p.role ?? 'accent']} {...(p.strong ? { weight: 'semibold' } : {})}>{p.text}</k.Text>
  return linkNode(k, { id: p.id, label: p.text, href: p.href, onOpen: p.onOpen, children: text })
}
