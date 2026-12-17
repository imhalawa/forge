import type { Surface } from '../../surface'
import type { ChipsProps } from './types'
import { lined } from '../../shared/lined'

/** Outlined chips that wrap: `borderStrong` off, `accent` outline and text on. No fill. */
export function desktop(k: Surface, p: ChipsProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="center" gap={space.gap} flexWrap="wrap">
      {p.chips.map(c => (
        <k.Box key={`chip:${p.id}:${c.id}`} flexShrink={0}
          borderStyle="round" borderColor={c.active ? color.accent : color.borderStrong}
          hover={k.can.hover && !c.active ? { borderColor: color.text } : undefined}>
          <k.Button key={`chip-button:${p.id}:${c.id}`} plain fill label={c.label} pressed={c.active} onPress={c.onToggle}>
            {lined(k, `${p.id}:${c.id}`, (
            <k.Box flexDirection="row" alignItems="center" columnGap={space.insetX} paddingX={space.inset}>
              {c.icon}
              <k.Text color={c.active ? color.accent : color.muted}>{c.label}</k.Text>
            </k.Box>))}
          </k.Button>
        </k.Box>
      ))}
    </k.Box>
  )
}
