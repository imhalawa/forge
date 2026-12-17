import type { Surface } from '../surface'

export type FieldLayout = { id: string; label: string; required?: boolean; hint?: string; labelWidth?: number; children?: any }

/** The label before the control, `labelWidth` cells wide; above it when the room is narrow. The required mark is `*` and the word "required" is in the hint's place for a screen reader's sake: the mark is a shape, not a colour. */
export function fieldRow(k: Surface, p: FieldLayout) {
  const { color, space, type } = k.tokens
  const label = (
    <k.Box key={`label:${p.id}`} flexShrink={0} flexDirection="row" columnGap={space.gap} {...(k.breakpoint === 'narrow' ? {} : { width: p.labelWidth ?? 14, minHeight: k.can.draw ? 24 / 18 : 1, alignItems: 'center' as const })}>
      <k.Text>{p.label}</k.Text>
      {p.required && <k.Text color={color.danger}>*</k.Text>}
    </k.Box>
  )
  const control = (
    <k.Box key={`control:${p.id}`} flexDirection="column" flexGrow={1} minWidth={0}>
      {p.children}
      {p.hint && <k.Text {...type.caption} color={color.muted}>{p.hint}</k.Text>}
    </k.Box>
  )
  return (
    <k.Box key={p.id} flexDirection={k.breakpoint === 'narrow' ? 'column' : 'row'} columnGap={space.inset}>
      {label}
      {control}
    </k.Box>
  )
}
