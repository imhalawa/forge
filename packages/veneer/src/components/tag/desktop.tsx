import type { Surface } from '../../surface'
import { controlRow } from '../../shared/control'
import type { TagProps } from './types'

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
  const text = <k.Text {...type.caption} color={ink} wrap="truncate-end">{p.text}</k.Text>
  if (p.emphasis === 'plain') return <k.Box key={p.id} flexShrink={0} alignSelf="flex-start">{text}</k.Box>
  return (
    <k.Box key={p.id} flexShrink={0} alignSelf="flex-start" borderStyle="round" borderColor={color.borderStrong}>
      {controlRow(k, p.id, [text])}
    </k.Box>
  )
}
