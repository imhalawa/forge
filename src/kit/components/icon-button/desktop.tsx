import { Icon } from '../../primitives/icon'
import { edge } from '../../shared/control'
import { inset, lined } from '../../shared/lined'
import { spacer } from '../../shared/spacer'
import { FILLER } from '../../shared/press'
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
  return (
    <k.Box key={`icon-button:${p.id}`} position="relative" flexShrink={0} alignSelf="flex-start"
      {...(p.pressed ? { borderStyle: 'round' as const, borderColor: color.accent } : {})}>
      {p.pressed ? target : edge(k, `icon-button:${p.id}`, target)}
      {/* An unlabelled press target over the icon: the Svg itself can't take presses. */}
      <k.Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
        <k.Button key={p.id} plain fill label={p.alt} pressed={p.pressed} onPress={p.onPress}><k.Text color="transparent" wrap="wrap">{FILLER}</k.Text></k.Button>
      </k.Box>
    </k.Box>
  )
}
