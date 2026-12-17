import { scopeOf } from '../../hover-scope'
import { Cell } from '../../primitives/cell'
import { Hoverable } from '../../primitives/hoverable'
import { nameTail, refButton, refInline } from '../../shared/tree-name'
import type { Surface } from '../../surface'
import type { TreeRowProps } from './types'

/** Tree lines in box-drawing glyphs: `│ ` per ancestor with later siblings, then `├─` (or `└─` for a last child) before the icon. Root rows have no line. A ▾ or ▸ for parents, an `accent` name for the selection. A reason is a second line under the name; time dropped when narrow. */
function trunk(p: TreeRowProps) {
  if (p.depth === 0) return ''
  const ends = p.last ?? []
  const trunks = Array.from({ length: p.depth - 1 }, (_, i) => (ends[i] ? '  ' : '│ ')).join('')
  return `${trunks}${ends[p.depth - 1] ? '└' : '├'}─`
}

/** The tree line on a row's later lines: each ancestor's `│ ` while it has later siblings, the row's own `│ ` while it does, then a `│` under its icon while its children are shown below. */
function trunkBelow(p: TreeRowProps) {
  const ends = p.last ?? []
  const above = p.depth === 0 ? '' : `${Array.from({ length: p.depth - 1 }, (_, i) => (ends[i] ? '  ' : '│ ')).join('')}${ends[p.depth - 1] ? '  ' : '│ '}`
  return `${above}${p.chevron?.open ? '│' : ' '}`
}

/** One row of the terminal tree. */
export function terminal(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const inline = !!p.detail && !!p.detailInline && k.breakpoint !== 'narrow'
  return (
    <k.Box key={p.id} flexDirection="column" position="relative" overflow="hidden" hover={{ scope }}>
      <k.Box key={`line:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.gap} paddingLeft={p.depth === 0 ? 0 : undefined}>
      <k.Box key={`lead:${p.id}`} flexDirection="row" flexShrink={0} columnGap={p.depth === 0 ? space.gap : 0}>
        {p.depth > 0 && <k.Text key={`trunk:${p.id}`} color={color.muted}>{trunk(p)}</k.Text>}
        {p.chevron
          ? <k.Button key={`chevron:${p.id}`} plain dimColor label={p.chevron.open ? '▾' : '▸'} onPress={p.chevron.onToggle} />
          : p.depth === 0 && <k.Box key={`indent:${p.id}`} width={space.indent} flexShrink={0} />}
        {p.leading}
      </k.Box>
      {refButton(k, p) || refInline(k, p)}
      {Cell(k, {
        id: `name:${p.id}`, clip: true,
        children: p.onSelect
          ? <k.Button key={`select:${p.id}`} plain onPress={p.onSelect}><k.Text color={p.selected ? color.accent : undefined} wrap="truncate-end">{p.name}</k.Text></k.Button>
          : <k.Text color={p.selected ? color.accent : undefined} wrap="truncate-end">{p.name}</k.Text>,
      })}
      {nameTail(k, p)}
      {inline && <k.Box key={`detail-inline:${p.id}`} flexShrink={1} minWidth={0} paddingLeft={space.gap}>{p.detail}</k.Box>}
      <k.Box key={`spacer:${p.id}`} flexGrow={1} />
      {k.breakpoint !== 'narrow' && p.meta !== undefined && Cell(k, { id: `meta:${p.id}`, children: <k.Text {...type.meta} wrap="truncate-end">{p.meta}</k.Text> })}
      {p.reveal && Hoverable(k, { id: `reveal:${p.id}`, scope, pinned: p.reveal.pinned, children: p.reveal.children })}
      </k.Box>
      {p.detail && !inline && (
        <k.Box key={`detail:${p.id}`} flexDirection="row">
          <k.Text key={`detail-trunk:${p.id}`} color={color.muted}>{trunkBelow(p)}</k.Text>
          <k.Box key={`detail-body:${p.id}`} minWidth={0} paddingLeft={p.depth === 0 ? 3 : p.chevron ? 2 : 1}>{p.detail}</k.Box>
        </k.Box>
      )}
      {p.base && p.depth === 0 && (
        // `┬` where the first child's `├─` or `└─` leaves it, in the column the root's own trunk uses. A root with no chevron is always open; a closed chevron has no children shown, so a plain line.
        <k.Box key={`base:${p.id}`} height={1} overflow="hidden" flexShrink={0}>
          <k.Text color={color.muted} wrap="wrap">{`${p.chevron && !p.chevron.open ? '─' : '┬'}${'─'.repeat(300)}`}</k.Text>
        </k.Box>
      )}
    </k.Box>
  )
}
