import type { Surface } from '../../surface'
import type { StatusBarProps } from './types'

/** Items, then the note at the far end, in a `border` outline (no fill), 30px high so a 24px toggle has 2px of air. The note truncates from medium down and is left out on a narrow site. */
export function desktop(k: Surface, p: StatusBarProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={p.id} borderStyle="round" borderColor={color.borderStrong} flexShrink={0} flexDirection="row" alignItems="center" columnGap={space.gap} paddingX={space.inset} paddingY={2 / 18} minHeight={30 / 18}>
      {p.items.map(i => <k.Box key={`item:${i.id}`} flexDirection="row" alignItems="center" columnGap={space.insetX}>{i.icon}<k.Text>{i.label}</k.Text></k.Box>)}
      <k.Box key={`${p.id}-spacer`} flexGrow={1} />
      {k.breakpoint !== 'narrow' && <k.Text key={`${p.id}-note`} dimColor wrap={k.breakpoint === 'wide' ? undefined : 'truncate-end'}>{p.note}</k.Text>}
      {p.trailing}
    </k.Box>
  )
}
