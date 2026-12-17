import type { Surface } from '../../surface'
import type { ChipsProps } from './types'
import { controlRow } from '../../shared/control'
import { press } from '../../shared/press'

export function desktop(k: Surface, p: ChipsProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="center" gap={space.gap} flexWrap="wrap">
      {p.chips.map(c => (
        <k.Box key={`chip:${p.id}:${c.id}`} flexShrink={0}
          borderStyle="round" borderColor={c.active ? color.accent : color.borderStrong}
          hover={k.can.hover && !c.active ? { borderColor: color.text } : undefined}>
          {press(k, `chip-button:${p.id}:${c.id}`, { label: c.label, pressed: c.active, onPress: c.onToggle },
            controlRow(k, `${p.id}:${c.id}`, [c.icon, <k.Text key={`text:${p.id}:${c.id}`} color={c.active ? color.accent : color.muted}>{c.label}</k.Text>]))}
        </k.Box>
      ))}
    </k.Box>
  )
}
