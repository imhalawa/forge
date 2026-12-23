import type { Surface } from '../surface'

export type LinkNodeProps = { id: string; label: string; href: string; onOpen?: (href: string) => unknown; children: any }

// The host Link opens the address itself. With onOpen the consumer opens it, so the text sits in a plain Button; on a drawing surface the Box makes it a card, so the words draw as pane Text and not as the native button's label. The terminal keeps the Text alone: a Box cannot sit in its Button's Text.
export const linkNode = (k: Surface, { id, label, href, onOpen, children }: LinkNodeProps) => (
  onOpen
    ? <k.Button key={id} plain label={label} onPress={() => onOpen(href)}>{k.can.draw ? <k.Box>{children}</k.Box> : children}</k.Button>
    : <k.Link key={id} href={href}>{children}</k.Link>
)
