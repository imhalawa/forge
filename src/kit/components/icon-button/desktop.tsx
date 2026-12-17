import { Icon } from '../../primitives/icon'
import { edge } from '../../shared/control'
import { inset, lined } from '../../shared/lined'
import { spacer } from '../../shared/spacer'
import { press } from '../../shared/press'
import type { Surface } from '../../surface'
import { Tag } from '../tag'
import type { IconButtonProps } from './types'

const SIDE = 3

export function desktop(k: Surface, p: IconButtonProps) {
  const { color, size } = k.tokens
  const content = (
    <k.Box key={`icon-button-row:${p.id}`} flexDirection="row" alignItems="center">
      {spacer(k, `${p.id}:side-start`, SIDE)}
      {Icon(k, { id: p.id, name: p.icon, alt: p.alt, role: p.pressed ? 'accent' : p.role })}
      {p.badge && spacer(k, `${p.id}:badge-gap`, size.gap)}
      {p.badge && Tag(k, { id: `badge:${p.id}`, text: p.badge, tone: 'muted', emphasis: 'count' })}
      {spacer(k, `${p.id}:side-end`, SIDE)}
    </k.Box>
  )
  const target = p.badge
    ? inset(k, `icon-button:${p.id}`, content, 1 / 18, { wrap: 'lined', top: 'lined-top', bottom: 'lined-bottom' })
    : lined(k, `icon-button:${p.id}`, content)
  return press(k, p.id, { label: p.alt, pressed: p.pressed, onPress: p.onPress },
    <k.Box key={`icon-button:${p.id}`} flexShrink={0} alignSelf="flex-start"
      {...(p.pressed ? { borderStyle: 'round' as const, borderColor: color.accent } : {})}>
      {p.pressed ? target : edge(k, `icon-button:${p.id}`, target)}
    </k.Box>, { flexShrink: 0, alignSelf: 'flex-start' })
}
