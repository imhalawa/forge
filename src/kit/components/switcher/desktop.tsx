import type { Surface } from '../../surface'
import type { SwitcherProps } from './types'
import { lined } from '../../shared/lined'

/** No track: options `space.insetX` apart; the chosen one takes one `accent` outline, accent text, the others are muted. No fill. The options wrap on a narrow site. */
export function desktop(k: Surface, p: SwitcherProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={`segments:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.insetX}
      flexShrink={0} alignSelf="flex-start" {...(k.breakpoint === 'narrow' && { flexWrap: 'wrap' as const })}>
      {p.options.map(o => {
        const chosen = o.value === p.value
        return (
          <k.Box key={`option:${p.id}:${o.value}`} flexShrink={0} borderStyle="round" borderColor={chosen ? color.accent : 'transparent'}
            hover={k.can.hover && !chosen ? { borderColor: color.borderStrong } : undefined}>
            <k.Button key={`${p.id}:${o.value}`} plain fill label={o.label} pressed={chosen} onPress={() => p.onChange(o.value)}>
              {lined(k, `${p.id}:${o.value}`, <k.Box paddingX={space.inset}><k.Text color={chosen ? color.accent : color.muted}>{o.label}</k.Text></k.Box>)}
            </k.Button>
          </k.Box>
        )
      })}
    </k.Box>
  )
}
