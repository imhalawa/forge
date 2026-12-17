import type { Surface } from '../../surface'
import { IconButton } from '../icon-button'
import type { ActionProps } from './types'
import { controlRow } from '../../shared/control'
import { press } from '../../shared/press'

export function desktop(k: Surface, p: ActionProps) {
  const { color, space, type } = k.tokens
  const tint = p.primary ? color.accent : color.borderStrong
  const role = p.role ?? (p.primary ? 'accent' : 'muted')
  const box = {
    key: `action:${p.id}`, flexShrink: 0, alignSelf: 'flex-start' as const, flexDirection: 'row' as const, alignItems: 'center' as const, borderStyle: 'round' as const, borderColor: tint,
    paddingX: space.inset, hover: k.can.hover ? { borderColor: p.primary ? color.accent : color.text } : undefined,
  }
  if (p.icon) return <k.Box key={`action:${p.id}`} alignSelf="flex-start">{IconButton(k, { id: p.id, icon: p.icon, alt: p.label, onPress: p.onPress, role })}</k.Box>
  const { paddingX: _, ...frame } = box
  return (
    <k.Box {...frame}>
      {press(k, p.id, { label: p.label, onPress: p.onPress },
        controlRow(k, p.id, [<k.Text key={`text:${p.id}`} {...(p.primary ? type.title : {})} color={p.role ? color[p.role] : p.primary ? color.accent : color.text}>{p.label}</k.Text>]))}
    </k.Box>
  )
}
