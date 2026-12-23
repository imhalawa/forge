import type { Surface } from '../../surface'
import type { ScrollAreaProps } from './types'

export function desktop(k: Surface, p: ScrollAreaProps) {
  if (!p.window) return <k.Box key={p.id} flexDirection="column" flexGrow={1}>{p.children}</k.Box>
  // Absolute only once scrolled: a pointer over an absolute Box counts as over its parent, so rows could not be hovered.
  const placed = p.window.offset > 0 ? { position: 'absolute' as const, top: -p.window.offset, left: 0, right: 0 } : {}
  return (
    <k.Box key={p.id} width="100%" height={p.window.height} overflow="hidden" position="relative" flexShrink={0}>
      <k.Box key={`${p.id}-window`} width="100%" flexDirection="column" {...placed}>{p.children}</k.Box>
    </k.Box>
  )
}
