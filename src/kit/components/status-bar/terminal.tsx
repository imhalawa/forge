import type { Surface } from '../../surface'
import type { StatusBarProps } from './types'

/** Items, then the note at the far end; on a narrow site the note is left out. */
export function terminal(k: Surface, p: StatusBarProps) {
  const { space } = k.tokens
  return (
    <k.Box key={p.id} height={p.pinned ? 1 : undefined} flexShrink={0} flexDirection="row" alignItems="center" columnGap={space.gap} paddingX={space.inset}>
      {p.items.flatMap(i => [i.icon, <k.Text key={`n:${i.id}`}>{i.label}</k.Text>])}
      <k.Box key={`${p.id}-spacer`} flexGrow={1} />
      {k.breakpoint !== 'narrow' && <k.Text key={`${p.id}-note`} dimColor wrap={k.breakpoint === 'wide' ? undefined : 'truncate-end'}>{p.note}</k.Text>}
      {p.trailing}
    </k.Box>
  )
}
