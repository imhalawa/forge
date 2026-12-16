import type { Surface } from '../../surface'
import type { TagProps } from './types'

/** Colored text; every emphasis but `plain` and `count` brackets it: a border would add two rows. */
export function terminal(k: Surface, p: TagProps) {
  const { color, space, tone, type } = k.tokens
  const count = p.emphasis === 'count'
  const text = p.emphasis === 'plain' || count ? p.text : `[${p.text}]`
  return (
    <k.Box key={p.id} flexShrink={0} paddingX={count ? 0 : space.inset}>
      <k.Text {...type.caption} color={count ? color.brand : color[tone[p.tone].text]}>{text}</k.Text>
    </k.Box>
  )
}
