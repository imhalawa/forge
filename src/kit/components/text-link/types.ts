import type { ColorRole } from '../../tokens'

export type TextLinkProps = {
  id: string
  text: string
  href: string
  onOpen?: (href: string) => unknown
  role?: ColorRole
  strong?: boolean
}
