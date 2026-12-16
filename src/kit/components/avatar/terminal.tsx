import type { Surface } from '../../surface'
import type { AvatarProps } from './types'

const BADGE = { approved: { glyph: '✓', role: 'success' }, changes: { glyph: '✗', role: 'danger' } } as const

/** The login's first letter, with a `✓` or `✗` after it for a review. */
export function terminal(k: Surface, p: AvatarProps) {
  const { color } = k.tokens
  const letter = (p.login.trim()[0] ?? '?').toUpperCase()
  const badge = p.review && p.review !== 'pending' ? BADGE[p.review] : undefined
  return (
    <k.Box key={`avatar:${p.id}`} flexDirection="row" flexShrink={0}>
      <k.Text color={color.muted}>{letter}</k.Text>
      {badge && <k.Text color={color[badge.role]}>{badge.glyph}</k.Text>}
    </k.Box>
  )
}
