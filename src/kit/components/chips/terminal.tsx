import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { ChipsProps } from './types'

/** Pressable words that wrap; the active chip is a primary button. */
export function terminal(k: Surface, p: ChipsProps) {
  const { space } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="center" columnGap={space.gap} flexWrap="wrap">
      {p.chips.map(c => (
        <k.Box key={`chip:${p.id}:${c.id}`} flexDirection="row" alignItems="center" columnGap={space.gap} paddingX={space.inset} flexShrink={0} position="relative">
          {c.icon}
          {Pressable(k, { id: `chip-button:${p.id}:${c.id}`, label: c.label, onPress: c.onToggle, selected: c.active, letter: c.letter })}
        </k.Box>
      ))}
    </k.Box>
  )
}
