import { ICON_META, type IconName } from '../../icons'
import type { Surface } from '../../surface'
import type { SectionProps } from './types'

/** The same outline in cells: the icon's glyph and the title, the trailing slot at the end, then the children. */
export function terminal(k: Surface, p: SectionProps) {
  const { color, space, type } = k.tokens
  const glyph = p.icon ? ICON_META[p.icon as IconName]?.glyph : undefined
  return (
    <k.Box key={p.id} flexDirection="column" paddingX={space.inset} borderStyle="round" borderColor={color.borderStrong}>
      <k.Box key={`head:${p.id}`} flexDirection="row" columnGap={space.gap}>
        {glyph && <k.Text color={color.muted}>{glyph}</k.Text>}
        <k.Box key={`title:${p.id}`} flexGrow={1} minWidth={0}><k.Text {...type.title}>{p.title}</k.Text></k.Box>
        {p.trailing && <k.Box key={`trailing:${p.id}`} flexShrink={0}>{p.trailing}</k.Box>}
      </k.Box>
      <k.Box key={`body:${p.id}`} flexDirection="column">{p.children}</k.Box>
    </k.Box>
  )
}
