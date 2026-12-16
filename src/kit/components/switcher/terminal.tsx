import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { SwitcherProps } from './types'

/** One pressable word per option, two cells apart, the chosen one a primary button; they wrap on a narrow site. */
export function terminal(k: Surface, p: SwitcherProps) {
  return (
    <k.Box key={`segments:${p.id}`} flexDirection="row" alignItems="center" columnGap={2} flexWrap={k.breakpoint === 'narrow' ? 'wrap' : undefined}>
      {p.options.map(o => Pressable(k, {
        id: `${p.id}:${o.value}`, label: o.label, onPress: () => p.onChange(o.value), selected: o.value === p.value, letter: `${p.id}:${o.value}`,
      }))}
    </k.Box>
  )
}
