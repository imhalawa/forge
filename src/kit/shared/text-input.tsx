import type { Surface } from '../surface'
import type { TextFieldProps } from '../components/text-field/types'

/** The host's Input in a box of `width` cells, then the unit. SearchField's input without its clear slot. */
export function textInput(k: Surface, p: TextFieldProps) {
  const { color, space } = k.tokens
  return (
    <k.Box key={`field:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.gap} {...(p.width ? { width: p.width + (p.unit ? p.unit.length + 1 : 0), flexShrink: 0 } : { flexGrow: 1, minWidth: 0 })}>
      <k.Box key={`input:${p.id}`} flexGrow={1} minWidth={0}>
        <k.Input key={p.id} placeholder={p.placeholder} value={p.value} onInput={(text: string) => p.onChange(text)} onSubmit={(text: string) => { p.onChange(text); p.onSubmit?.(text) }} />
      </k.Box>
      {p.unit && <k.Text color={color.muted}>{p.unit}</k.Text>}
    </k.Box>
  )
}
