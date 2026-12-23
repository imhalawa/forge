import type { ColorRole } from '../../tokens'

export type TreeRowProps = {
  id: string
  name: string
  ref?: { text: string; role?: ColorRole; href: string; onOpen?: (href: string) => unknown }
  count?: string
  counts?: { icon: string; role: ColorRole; text: string; alt?: string; glyph?: string }[]
  depth: number
  last?: boolean[]
  selected: boolean
  onSelect?: () => unknown
  chevron?: { open: boolean; onToggle: () => unknown }
  leading?: any
  detail?: any
  nameWidth?: number
  refWidth?: number
  refEmphasis?: 'strong'
  detailPlacement?: 'inline' | 'below'
  detailAlign?: 'name' | 'start'
  /** Deprecated: use `detailPlacement: 'inline'`. */
  detailInline?: boolean
  base?: boolean
  compact?: boolean
  meta?: string
  reserve?: { meta?: boolean; slot?: boolean; chevron?: boolean }
  spacing?: { meta?: number }
  reveal?: { pinned: boolean; children: any; slots?: number }
}

export const isInline = (p: Pick<TreeRowProps, 'detailPlacement' | 'detailInline'>) => (p.detailPlacement ?? (p.detailInline ? 'inline' : 'below')) === 'inline'
