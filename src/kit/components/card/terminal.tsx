import type { Surface } from '../../surface'
import { header, issues, TONE_ICON } from '../../shared/card'
import type { CardProps } from './types'

/** Two rows, never filled: the status (glyph and title in the tone, counts, actions) and the issues. */
export function terminal(k: Surface, p: CardProps) {
  const { color, space, type, tone } = k.tokens
  const t = p.tone ?? 'danger'
  const title = <k.Box key={`${p.id}-title`} flexShrink={0}><k.Text {...type.title} color={color[tone[t].text]}>{p.counts?.length ? p.title : `${TONE_ICON[t].glyph} ${p.title}`}</k.Text></k.Box>
  return (
    <k.Box key={p.id} flexDirection="column" paddingX={space.inset}>
      {header(k, p, title)}
      {issues(k, p)}
    </k.Box>
  )
}
