import { scopeOf } from '../../hover-scope'
import { Hoverable } from '../../primitives/hoverable'
import { Icon } from '../../primitives/icon'
import { Shape } from '../../primitives/shape'
import { nameTail, refLink } from '../../shared/tree-name'
import type { Surface } from '../../surface'
import type { TreeRowProps } from './types'

// shortcut: px from the desktop adapter's 8x18 cell; follow the host's metrics once published.
const PITCH = 32 // one level: the trunk runs under the parent's icon, so a child starts 4px past it (a leaf's icon 22px from the trunk)
const INSET = 4
const CELL_W = 8
const ROW = 24 / 18 // a one-line row is 24px, with no border: rows touch, so the tree lines run unbroken; a long name wraps and the row grows
const CHEVRON = 2 // cells: 16px
const TIME = 6 // cells: 48px
const SLOT = 24 / 8 // 24px, the IconButton: always reserved so the time column lines up
const NAME_AT = 6 // cells: chevron 16px, gap 8, icon 16px, gap 8, so the reason starts under the name

/** Tree lines at each ancestor's chevron: through while that ancestor has later siblings, and an elbow into this row at its own parent's line. */
function guides(k: Surface, p: TreeRowProps) {
  if (p.depth === 0) return null
  const { size, ink } = k.tokens
  const x = (i: number) => INSET + 31.5 + PITCH * i // the parent's icon centre: its 16px chevron column, a 4px gap, half the icon
  const ends = p.last ?? []
  const mid = 11.5
  const reach = INSET + PITCH * p.depth + (p.chevron ? 3 : 17)
  const d = Array.from({ length: p.depth }, (_, i) => {
    if (i < p.depth - 1) return ends[i] ? '' : `M${x(i)} 0v${size.guide}`
    return `M${x(i)} 0v${ends[i] ? mid : size.guide}M${x(i)} ${mid}H${reach}`
  }).join('')
  return Shape(k, {
    id: `guide:${p.id}`, width: reach + 1, height: size.guide, alt: '', at: { top: 0, left: 0 },
    markup: `<path d="${d}" stroke="${ink.muted}" stroke-width="${size.rule}" fill="none" shape-rendering="crispEdges"/>`,
  })
}

/** 26px high, one grid: chevron column, status icon, name, then time (56px) and action slot (26px) at the end. A long name wraps instead of truncating. A reason is a second line under the name. Each level steps 32px: the tree line runs under the parent's icon; tree lines run through the ancestors and elbow into the row. No border, no fill: rows touch, so the tree is one piece. Selection is a 2px accent bar at the row's left edge and an accent name (the row is also `pressed`); hover reveals the action slot. */
export function desktop(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const narrow = k.breakpoint === 'narrow'
  return (
    <k.Box key={p.id} flexDirection="column" flexShrink={0} position="relative" overflow="hidden" hover={{ scope }}>
      {guides(k, p)}
      {p.selected && Shape(k, { id: `selected:${p.id}`, width: 2, height: k.tokens.size.guide, alt: '', at: { top: 0, left: 0 }, markup: `<path d="M1 0v${k.tokens.size.guide}" stroke="${k.tokens.ink.accent}" stroke-width="2" fill="none" shape-rendering="crispEdges"/>` })}
      <k.Box key={`line:${p.id}`} flexDirection="row" alignItems="flex-start" columnGap={space.gap} minHeight={ROW}
        paddingLeft={(INSET + PITCH * p.depth) / CELL_W} paddingRight={0.5}>
      <k.Box key={`chevron-col:${p.id}`} width={CHEVRON} height={ROW} flexShrink={0} position="relative" alignItems="center">
        {p.chevron && Icon(k, { id: `chevron-icon:${p.id}`, name: p.chevron.open ? 'chevron-down' : 'chevron-right', alt: p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`, role: 'muted' })}
        {p.chevron && (
          <k.Box position="absolute" top={1 / 18} left={-0.5} right={-0.5} bottom={1 / 18}>
            <k.Button key={`chevron:${p.id}`} plain fill role="disclosure" label={p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`} expanded={p.chevron.open} onPress={p.chevron.onToggle}><k.Text color="transparent">{'  '}</k.Text></k.Button>
          </k.Box>
        )}
      </k.Box>
      {p.leading && <k.Box key={`leading:${p.id}`} height={ROW} flexShrink={0} alignItems="center">{p.leading}</k.Box>}
      {p.ref && <k.Box key={`ref-col:${p.id}`} flexShrink={0} paddingY={3 / 18}>{refLink(k, p)}</k.Box>}
      <k.Box key={`name:${p.id}`} flexShrink={1} flexGrow={1} minWidth={0}>
        {(() => {
          const label = (
            <k.Box key={`label:${p.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={space.gap} paddingY={3 / 18}>
              <k.Text color={p.selected ? color.accent : undefined}>{p.name}</k.Text>
              {nameTail(k, p)}
            </k.Box>
          )
          return p.onSelect
            ? <k.Button key={`select:${p.id}`} plain fill role="row" pressed={p.selected} onPress={p.onSelect}>{label}</k.Button>
            : label
        })()}
      </k.Box>
      {!narrow && (
        <k.Box key={`meta:${p.id}`} width={TIME} flexShrink={0} justifyContent="flex-end" paddingY={3 / 18}>
          {p.meta !== undefined && <k.Text {...type.meta} wrap="truncate-end">{p.meta}</k.Text>}
        </k.Box>
      )}
      <k.Box key={`slot:${p.id}`} width={SLOT} height={ROW} flexShrink={0} alignItems="center" justifyContent="flex-end">
        {p.reveal && Hoverable(k, { id: `reveal:${p.id}`, scope, pinned: p.reveal.pinned || p.selected, children: p.reveal.children })}
      </k.Box>
      </k.Box>
      {p.detail && (
        <k.Box key={`detail:${p.id}`} minWidth={0} paddingLeft={(INSET + PITCH * p.depth) / CELL_W + NAME_AT} paddingRight={SLOT}>{p.detail}</k.Box>
      )}
    </k.Box>
  )
}
