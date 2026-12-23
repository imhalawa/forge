import { ICON_META, icon, type IconName } from '../icons'
import type { Surface } from '../surface'
import type { ColorRole } from '../tokens'

export type IconProps = { id: string; name: string; alt?: string; role?: ColorRole; glyph?: string }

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
    <k.Box key={`icon:${p.id}`} flexShrink={0} minHeight={1} alignItems="center" justifyContent="center">
      <k.Svg source={icon(source, k.tokens.ink[role], k.tokens.size.stroke)} alt={alt} width={size} height={size} />
    </k.Box>
  )
}
