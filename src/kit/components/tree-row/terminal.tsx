import { scopeOf } from '../../hover-scope'
import { Cell } from '../../primitives/cell'
import { Hoverable } from '../../primitives/hoverable'
import { nameTail, refButton, refColumn, refInline } from '../../shared/tree-name'
import type { Surface } from '../../surface'
import { isInline } from './types'
import type { TreeRowProps } from './types'

function trunk(p: TreeRowProps) {
  if (p.depth === 0) return ''
  const ends = p.last ?? []
  const trunks = Array.from({ length: p.depth - 1 }, (_, i) => (ends[i] ? '  ' : '│ ')).join('')
  return `${trunks}${ends[p.depth - 1] ? '└' : '├'}${p.chevron ? '─' : '──'}`
}

// shortcut: a detail's tree line stops after 200 lines, raise it if a detail grows past that.
const GUIDE_LINES = 200

function trunkBelow(p: TreeRowProps) {
  const ends = p.last ?? []
  const above = p.depth === 0 ? '' : `${Array.from({ length: p.depth - 1 }, (_, i) => (ends[i] ? '  ' : '│ ')).join('')}${ends[p.depth - 1] ? '  ' : '│ '}`
  return `${above}${p.chevron?.open ? '│' : ' '}`
}

export function terminal(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const ref = refButton(k, p) || refInline(k, p)
  const inline = !!p.detail && isInline(p) && k.breakpoint !== 'narrow'
  return (
    <k.Box key={p.id} flexDirection="column" position="relative" overflow="hidden" hover={{ scope }}>
      <k.Box key={`line:${p.id}`} flexDirection="row" alignItems="center" columnGap={space.gap} paddingLeft={p.depth === 0 ? 0 : undefined}>
      <k.Box key={`lead:${p.id}`} flexDirection="row" flexShrink={0} columnGap={p.depth === 0 ? space.gap : 0}>
        {p.depth > 0 && <k.Text key={`trunk:${p.id}`} color={color.muted}>{trunk(p)}</k.Text>}
        {p.chevron
          ? <k.Button key={`chevron:${p.id}`} plain dimColor label={p.chevron.open ? '▾' : '▸'} onPress={p.chevron.onToggle} />
          : p.depth === 0 && p.reserve?.chevron !== false && <k.Box key={`indent:${p.id}`} width={space.indent} flexShrink={0} />}
        {p.leading}
      </k.Box>
      {ref && Cell(k, { id: `ref-cell:${p.id}`, children: refColumn(k, p, ref) })}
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
          <k.Box key={`detail-guide:${p.id}`} width={trunkBelow(p).length} flexShrink={0} position="relative" overflow="hidden">
            <k.Box position="absolute" top={0} left={0}>
              <k.Text key={`detail-trunk:${p.id}`} color={color.muted}>{Array(GUIDE_LINES).fill(trunkBelow(p)).join('\n')}</k.Text>
            </k.Box>
          </k.Box>
          <k.Box key={`detail-body:${p.id}`} flexShrink={1} minWidth={0} paddingLeft={p.detailAlign === 'start' ? 0 : p.depth === 0 ? 3 : p.leading ? 2 : 1}>{p.detail}</k.Box>
        </k.Box>
      )}
      {p.base && p.depth === 0 && (
        <k.Box key={`base:${p.id}`} height={1} overflow="hidden" flexShrink={0}>
          <k.Text color={color.muted} wrap="wrap">{`${p.chevron && !p.chevron.open ? '─' : '┬'}${'─'.repeat(300)}`}</k.Text>
        </k.Box>
      )}
    </k.Box>
  )
}
