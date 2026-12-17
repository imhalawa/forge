import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import { Tag } from '../tag'
import type { DropdownOption, DropdownProps } from './types'
import { scopeOf } from '../../hover-scope'
import { controlRow, edge, FILL } from '../../shared/control'
import { press } from '../../shared/press'
import { spacer } from '../../shared/spacer'

const OPTION = 20

export function desktop(k: Surface, p: DropdownProps) {
  const { color, size, space } = k.tokens
  const glyph = (id: string, o: DropdownOption) => o.icon && Icon(k, { id, name: o.icon, alt: o.label })
  const chosen = p.options.find(o => o.value === p.value) ?? p.options[0]
  const label = chosen?.label ?? p.value
  const scope = scopeOf(p.id)
  const hover = k.can.hover && !p.open
  const row = controlRow(k, `dropdown:${p.id}`, [
    chosen && glyph(`dropdown:${p.id}`, chosen),
    <k.Text key={`label:${p.id}`} wrap="truncate-end">{label}</k.Text>,
    k.breakpoint === 'narrow' && FILL,
    Icon(k, { id: `toggle:${p.id}`, name: 'chevron-down', alt: '', role: 'muted' }),
  ], { pad: k.breakpoint === 'narrow' ? size.pad / 2 : undefined, extra: { flexGrow: 1, minWidth: 0 } })
  const ring = (
    <k.Box key={`ring:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0}
      borderStyle="round" borderColor={p.open ? color.accent : color.borderStrong} hover={hover ? { scope, borderColor: color.text } : undefined} />
  )
  const trigger = (
    <k.Box key={`dropdown:${p.id}`} flexShrink={1} minWidth={0}
      alignSelf={k.breakpoint === 'narrow' ? undefined : 'flex-start'} hover={hover ? { scope } : undefined}>
      {press(k, p.id, { label, expanded: !!p.open, group: `menu:${p.id}`, onDismiss: p.open ? p.onToggle : undefined, onPress: p.onToggle },
        <k.Box key={`face:${p.id}`} flexDirection="column" flexGrow={1} minWidth={0}>{edge(k, `dropdown:${p.id}`, row)}{ring}</k.Box>,
        { flexGrow: 1, minWidth: 0 })}
    </k.Box>
  )
  const place = k.breakpoint === 'narrow' ? { left: 0, right: 0 } : { left: p.at?.left ?? 0 }
  const menu = (
    <k.Box key={`menu:${p.id}`} position="absolute" top={p.at?.top ?? 2} {...place} flexDirection="column" padding={space.gap}
      borderStyle="round" borderColor={color.borderStrong} backgroundColor={color.surface}>
      {p.options.flatMap((o, i) => {
        const picked = o.value === p.value
        return [
          i > 0 && spacer(k, `option-gap:${p.id}:${o.value}`, 1, size.gap),
          <k.Box key={`option:${p.id}:${o.value}`}>
            {press(k, `pick:${p.id}:${o.value}`, { label: o.label, pressed: picked, group: `menu:${p.id}`, onDismiss: p.onToggle, onPress: () => p.onPick(o.value) },
              controlRow(k, `option:${p.id}:${o.value}`, [
                glyph(`option:${p.id}:${o.value}`, o),
                <k.Box key={`label:${p.id}:${o.value}`} flexGrow={1} minWidth={0}><k.Text color={picked ? color.accent : color.text} weight={picked ? 'semibold' : undefined} wrap="truncate-end">{o.label}</k.Text></k.Box>,
                o.meta && Tag(k, { id: `meta:${p.id}:${o.value}`, text: o.meta, tone: 'muted', emphasis: 'count' }),
              ], { content: OPTION }), { flexGrow: 1 })}
          </k.Box>,
        ]
      })}
    </k.Box>
  )
  return { trigger, menu: p.open ? menu : null }
}
