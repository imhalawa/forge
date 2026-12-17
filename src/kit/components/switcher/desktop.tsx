import type { Surface } from '../../surface'
import type { SwitcherProps } from './types'
import { controlRow, edge } from '../../shared/control'
import { press } from '../../shared/press'

export function desktop(k: Surface, p: SwitcherProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={`segments:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.insetX}
      flexShrink={0} alignSelf="flex-start" {...(k.breakpoint === 'narrow' && { flexWrap: 'wrap' as const })}>
      {p.options.map(o => {
        const chosen = o.value === p.value
        return (
          <k.Box key={`option:${p.id}:${o.value}`} flexShrink={0} {...(chosen ? { borderStyle: 'round' as const, borderColor: color.accent } : {})}>
            {(chosen ? (x: any) => x : (x: any) => edge(k, `${p.id}:${o.value}`, x))(
              press(k, `${p.id}:${o.value}`, { label: o.label, pressed: chosen, onPress: () => p.onChange(o.value) },
                controlRow(k, `${p.id}:${o.value}`, [<k.Text key={`text:${p.id}:${o.value}`} color={chosen ? color.accent : color.muted}>{o.label}</k.Text>])))}
          </k.Box>
        )
      })}
    </k.Box>
  )
}
