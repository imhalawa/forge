import { ICON_META, icon, type IconName } from '../icons'
import type { Surface } from '../surface'
import type { ColorRole } from '../tokens'

/** `alt`, `role` and `glyph` default to the icon's `ICON_META` entry when it has one. */
export type IconProps = { id: string; name: string; alt?: string; role?: ColorRole; glyph?: string }

/** An SVG icon where the surface draws, a colored glyph (or nothing) where it doesn't. */
export function Icon(k: Surface, p: IconProps) {
  const meta = ICON_META[p.name as IconName]
  const role = p.role ?? meta?.role ?? 'muted'
  const glyph = p.glyph ?? meta?.glyph
  const alt = p.alt ?? meta?.alt ?? p.name
  if (!k.can.draw) return glyph ? <k.Text key={`icon:${p.id}`} color={k.tokens.color[role]}>{glyph}</k.Text> : null
  const source = k.icons[p.name]
  if (!source) return <k.Text key={`icon:${p.id}`} color={k.tokens.color[role]}>{alt}</k.Text>
  const size = k.tokens.size.icon
  return (
    <k.Box key={`icon:${p.id}`} flexShrink={0} minHeight={1} alignItems="center">
      <k.Svg source={icon(source, k.tokens.ink[role])} alt={alt} width={size} height={size} />
    </k.Box>
  )
}
