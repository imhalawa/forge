import type { Surface } from '../surface'

export type LinkNodeProps = { id: string; label: string; href: string; onOpen?: (href: string) => unknown; children: any }

// The host Link opens the address itself. With onOpen the consumer opens it, so the text sits in a plain Button that keeps no card, tint or ring around anything but the words.
export const linkNode = (k: Surface, { id, label, href, onOpen, children }: LinkNodeProps) => (
  onOpen
    ? <k.Button key={id} plain label={label} onPress={() => onOpen(href)}>{children}</k.Button>
    : <k.Link key={id} href={href}>{children}</k.Link>
)
