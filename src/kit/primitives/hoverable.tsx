import type { Surface } from '../surface'

export type HoverableProps = { id: string; scope: string; pinned: boolean; children: any }

/** Shown while its hover scope is hovered; always shown when pinned or where the surface has no hover. */
export function Hoverable(k: Surface, p: HoverableProps) {
  const shown = p.pinned || !k.can.hover
  return (
    <k.Box key={p.id} flexShrink={0} {...(shown ? { display: 'flex' as const } : { display: 'none' as const, hover: { scope: p.scope, display: 'flex' as const } })}>
      {p.children}
    </k.Box>
  )
}
