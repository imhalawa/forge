import { TONE_ICON } from '../../shared/card'
import type { Surface } from '../../surface'
import type { NoticeProps } from './types'

/** The tone glyph in its colour, a bold title and the text at full strength. */
export function terminal(k: Surface, p: NoticeProps) {
  const { color, space, type, tone } = k.tokens
  const t = p.tone ?? 'info'
  return (
    <k.Box key={p.id} flexDirection="row" columnGap={space.gap}>
      <k.Text color={color[tone[t].text]}>{TONE_ICON[t].glyph}</k.Text>
      <k.Box key={`body:${p.id}`} flexDirection="column" flexShrink={1} minWidth={0}>
        {p.title && <k.Text {...type.title}>{p.title}</k.Text>}
        <k.Text>{p.text}</k.Text>
      </k.Box>
    </k.Box>
  )
}
