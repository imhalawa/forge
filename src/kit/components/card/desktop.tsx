import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import { header, issues, TONE_ICON } from '../../shared/card'
import type { CardProps } from './types'

/** The title is a plain noun ("Tests", "Build"); the counts, each an icon and a number, say how it went. The tone icon leads the title only when there are no counts. Two messages, two rows: the status (title, counts, actions) and, under it, the issues. Outlined, no fill; under the pointer the outline takes the tone. */
export function desktop(k: Surface, p: CardProps) {
  const { color, space, type, tone } = k.tokens
  const t = p.tone ?? 'danger'
  const ink = color[tone[t].text]
  const title = (
    <k.Box key={`${p.id}-title`} flexDirection="row" alignItems="center" columnGap={space.gap} flexShrink={0}>
      {!p.counts?.length && Icon(k, { id: `card:${p.id}`, name: TONE_ICON[t].name, alt: '', role: tone[t].text })}
      <k.Text {...type.title}>{p.title}</k.Text>
    </k.Box>
  )
  return (
    <k.Box key={p.id} flexDirection="column" gap={space.insetY} paddingX={space.inset} paddingY={space.insetY} borderStyle="round" borderColor={color.borderStrong}
      hover={k.can.hover ? { borderColor: ink } : undefined}>
      {header(k, p, title)}
      {issues(k, p)}
    </k.Box>
  )
}
