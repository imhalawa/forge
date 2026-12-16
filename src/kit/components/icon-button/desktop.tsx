import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import { Tag } from '../tag'
import type { IconButtonProps } from './types'

/** A 16px icon in a 24px target (3px around, 1px border), level with every control; under the pointer the target takes a `borderStrong` outline. A badge is a count chip beside the icon. */
export function desktop(k: Surface, p: IconButtonProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={`icon-button:${p.id}`} position="relative" flexShrink={0} alignSelf="flex-start" flexDirection="row" alignItems="center" columnGap={space.insetX} paddingX={3 / 8} paddingY={p.badge ? 1 / 18 : 2 / 18}
      borderStyle="round" borderColor={p.pressed ? color.accent : 'transparent'} hover={k.can.hover && !p.pressed ? { borderColor: color.borderStrong } : undefined}>
      {Icon(k, { id: p.id, name: p.icon, alt: p.alt, role: p.pressed ? 'accent' : p.role })}
      {p.badge && Tag(k, { id: `badge:${p.id}`, text: p.badge, tone: 'muted', emphasis: 'count' })}
      {/* An unlabelled press target over the icon: the Svg itself can't take presses. */}
      <k.Box position="absolute" top={0} left={0} right={0} bottom={0}>
        <k.Button key={p.id} plain fill label={p.alt} pressed={p.pressed} onPress={p.onPress}><k.Text color="transparent">{'  '}</k.Text></k.Button>
      </k.Box>
    </k.Box>
  )
}
