import { Icon } from '../../primitives/icon'
import { TONE_ICON } from '../../shared/card'
import type { Surface } from '../../surface'
import type { NoticeProps } from './types'

/** A message that has to be seen: a solid tone icon, an optional bold title, and the text at full strength, inside a 1px neutral outline; the tone is on the icon. No fill. */
export function desktop(k: Surface, p: NoticeProps) {
  const { color, space, type, tone } = k.tokens
  const t = p.tone ?? 'info'
  const ink = tone[t].text
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="flex-start" columnGap={space.gap} paddingX={space.inset} paddingY={space.insetY} borderStyle="round" borderColor={color.borderStrong}>
      {Icon(k, { id: `notice:${p.id}`, name: TONE_ICON[t].name, alt: t, role: ink, glyph: TONE_ICON[t].glyph })}
      <k.Box key={`body:${p.id}`} flexDirection="column" flexShrink={1} minWidth={0}>
        {p.title && <k.Text {...type.title}>{p.title}</k.Text>}
        <k.Text>{p.text}</k.Text>
      </k.Box>
    </k.Box>
  )
}
