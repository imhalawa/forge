import type { Surface } from '../../surface'
import { IconButton } from '../icon-button'
import type { ActionProps } from './types'
import { lined } from '../../shared/lined'

/** An outline: `borderStrong` at rest, `text` under the pointer, the primary one in `accent`. No fill. With an `icon` it is a toolbar icon button, as in VS Code: borderless at rest, outlined under the pointer, the label only its accessible name. */
export function desktop(k: Surface, p: ActionProps) {
  const { color, space, type } = k.tokens
  const tint = p.primary ? color.accent : color.borderStrong
  const role = p.primary ? 'accent' : 'muted'
  const box = {
    key: `action:${p.id}`, flexShrink: 0, alignSelf: 'flex-start' as const, flexDirection: 'row' as const, alignItems: 'center' as const, borderStyle: 'round' as const, borderColor: tint,
    paddingX: space.inset, hover: k.can.hover ? { borderColor: p.primary ? color.accent : color.text } : undefined,
  }
  if (p.icon) return <k.Box key={`action:${p.id}`} alignSelf="flex-start">{IconButton(k, { id: p.id, icon: p.icon, alt: p.label, onPress: p.onPress, role })}</k.Box>
  const { paddingX, ...frame } = box
  return (
    <k.Box {...frame}>
      <k.Button key={p.id} plain fill label={p.label} onPress={p.onPress}>
        {lined(k, p.id, (
        <k.Box paddingX={paddingX} alignItems="center">
          <k.Text {...(p.primary ? type.title : {})} color={p.primary ? color.accent : color.text}>{p.label}</k.Text>
        </k.Box>))}
      </k.Button>
    </k.Box>
  )
}
