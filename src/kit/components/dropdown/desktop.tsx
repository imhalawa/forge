import { Icon } from '../../primitives/icon'
import type { Surface } from '../../surface'
import { Tag } from '../tag'
import type { DropdownOption, DropdownProps } from './types'
import { lined } from '../../shared/lined'

/** Returns the trigger and, when open, the floating menu for the caller to place. On a narrow site the trigger and menu span the parent. The menu sits two cells down by default, below the 24px trigger. No fills but the menu's own surface, which hides what is under it. */
export function desktop(k: Surface, p: DropdownProps) {
  const { color, space, type } = k.tokens
  const glyph = (id: string, o: DropdownOption) => o.icon && Icon(k, { id, name: o.icon, alt: o.label })
  const chosen = p.options.find(o => o.value === p.value) ?? p.options[0]
  const label = chosen?.label ?? p.value
  const trigger = (
    <k.Box key={`dropdown:${p.id}`} flexShrink={1} minWidth={0}
      alignSelf={k.breakpoint === 'narrow' ? undefined : 'flex-start'}
      borderStyle="round" borderColor={p.open ? color.accent : color.borderStrong} hover={k.can.hover && !p.open ? { borderColor: color.text } : undefined}>
      <k.Button key={p.id} plain fill label={label} expanded={!!p.open} group={`menu:${p.id}`} onDismiss={p.open ? p.onToggle : undefined} onPress={p.onToggle}>
        {lined(k, `dropdown:${p.id}`, (
        <k.Box flexDirection="row" alignItems="center" columnGap={space.insetX} paddingX={space.inset} minWidth={0}>
          {chosen && glyph(`dropdown:${p.id}`, chosen)}
          <k.Text wrap="truncate-end">{label}</k.Text>
          {k.breakpoint === 'narrow' && <k.Box key={`fill:${p.id}`} flexGrow={1} />}
          {Icon(k, { id: `toggle:${p.id}`, name: 'chevron-down', alt: '', role: 'muted' })}
        </k.Box>), { flexGrow: 1, minWidth: 0 })}
      </k.Button>
    </k.Box>
  )
  const place = k.breakpoint === 'narrow' ? { left: 0, right: 0 } : { left: p.at?.left ?? 0 }
  const menu = (
    <k.Box key={`menu:${p.id}`} position="absolute" top={p.at?.top ?? 2} {...place} flexDirection="column" padding={space.gap}
      borderStyle="round" borderColor={color.borderStrong} backgroundColor={color.surface}>
      {p.options.map(o => {
        const picked = o.value === p.value
        return (
          <k.Box key={`option:${p.id}:${o.value}`}
            borderStyle="round" borderColor={picked ? color.accent : 'transparent'} hover={k.can.hover ? { borderColor: color.borderStrong } : undefined}>
            <k.Button key={`pick:${p.id}:${o.value}`} plain fill label={o.label} pressed={picked} group={`menu:${p.id}`} onDismiss={p.onToggle} onPress={() => p.onPick(o.value)}>
              {lined(k, `option:${p.id}:${o.value}`, (
              <k.Box flexDirection="row" alignItems="center" columnGap={space.insetX} paddingX={space.inset} minWidth={0}>
                {glyph(`option:${p.id}:${o.value}`, o)}
                <k.Box key={`label:${p.id}:${o.value}`} flexGrow={1} minWidth={0}><k.Text color={picked ? color.accent : color.text} wrap="truncate-end">{o.label}</k.Text></k.Box>
                {o.meta && Tag(k, { id: `meta:${p.id}:${o.value}`, text: o.meta, tone: 'muted', emphasis: 'count' })}
              </k.Box>), { flexGrow: 1, minWidth: 0 })}
            </k.Button>
          </k.Box>
        )
      })}
    </k.Box>
  )
  return { trigger, menu: p.open ? menu : null }
}
