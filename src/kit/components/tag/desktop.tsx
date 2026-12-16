import type { Surface } from '../../surface'
import type { TagProps } from './types'

/** Tone text in a tone outline; `plain` drops the outline. `count` is the one tinted chip: brand text on a light brand tint. */
export function desktop(k: Surface, p: TagProps) {
  const { color, space, tone, type } = k.tokens
  if (p.emphasis === 'count') {
    return (
      <k.Box key={p.id} flexShrink={0} paddingX={space.insetX} borderStyle="round" borderColor={color.brandFill} backgroundColor={color.brandFill}>
        <k.Text {...type.caption} {...type.meta} dimColor={false} color={color.brand}>{p.text}</k.Text>
      </k.Box>
    )
  }
  const ink = color[tone[p.tone].text]
  const box = p.emphasis === 'plain' ? { borderStyle: 'round', borderColor: 'transparent' } : { borderStyle: 'round', borderColor: color.borderStrong }
  return (
    <k.Box key={p.id} flexShrink={0} alignSelf="flex-start" paddingX={space.inset} {...box}>
      <k.Text {...type.caption} color={ink} wrap="truncate-end">{p.text}</k.Text>
    </k.Box>
  )
}
