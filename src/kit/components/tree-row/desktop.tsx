import { scopeOf } from '../../hover-scope'
import { Hoverable } from '../../primitives/hoverable'
import { Shape } from '../../primitives/shape'
import { inset } from '../../shared/lined'
import { spacer } from '../../shared/spacer'
import { rule } from '../../shared/rule'
import { keyText, nameTail, refColumn, refInline } from '../../shared/tree-name'
import { press, reach } from '../../shared/press'
import type { Surface } from '../../surface'
import { isInline } from './types'
import type { TreeRowProps } from './types'

const METRICS = {
  regular: { inset: 4, step: 40, lead: 8, col: 16, afterCol: 0, afterIcon: 0, chipGap: 0, chevronStop: 0, leafStop: 4 },
  compact: { inset: 0, step: 28, lead: 0, col: 8, afterCol: 4, afterIcon: 6, chipGap: 4, chevronStop: 4, leafStop: 2 },
}
type Metrics = (typeof METRICS)['regular']
const metrics = (p: TreeRowProps): Metrics => (p.compact ? METRICS.compact : METRICS.regular)
const ROW = 24 / 18
const TARGET = 24
const GAP = 8
const NAME_FLOOR = 8
const META = 48
const SLOT = 24 / 8
const PAD = (ROW - 1) / 2 // Box height, not padding: the host rounds fractional padding down (2px of 3.33 at a 20px line) but takes fractional height exactly.

const padded = (k: Surface, id: string, child: any, extra: Record<string, unknown> = {}) =>
  inset(k, id, child, PAD, { wrap: 'padded', top: 'pad-top', bottom: 'pad-bottom' }, extra)

const space_ = spacer

const bare = (p: TreeRowProps) => p.depth === 0 && !p.chevron && p.reserve?.chevron === false

// An 8px box on whole pixels, so the glyph lands on the same grid at every level and in both states.
const compactChevron = (k: Surface, open: boolean, alt: string) => (
  <k.Svg
    source={`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="${open ? 'M1 2.5L4 5.5L7 2.5' : 'M2.5 1L5.5 4L2.5 7'}"/></svg>`}
    alt={alt} width={8} height={8} />
)

const chevron = (k: Surface, id: string, open: boolean, alt: string, compact?: boolean) => (
  <k.Box key={`chevron-icon:${id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
    {compact ? compactChevron(k, open, alt) : <k.Svg
      source={open
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="5" viewBox="0 0 8 5" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L7.2 0.8"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="5" height="8" viewBox="0 0 5 8" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L0.8 7.2"/></svg>`}
      alt={alt} width={open ? 8 : 5} height={open ? 5 : 8} />}
  </k.Box>
)

const colX = (m: Metrics, i: number) => m.inset + m.step * i + m.lead
const iconX = (m: Metrics, i: number) => colX(m, i) + m.col + m.afterCol
const lineX = (m: Metrics, i: number) => iconX(m, i) + 7.5

function guides(k: Surface, p: TreeRowProps) {
  if (p.depth === 0) return null
  const m = metrics(p)
  const { size, ink } = k.tokens
  const ends = p.last ?? []
  const stroke = `stroke="${ink.muted}" stroke-width="${size.rule}" fill="none" shape-rendering="crispEdges"`
  const d = Array.from({ length: p.depth }, (_, i) => (ends[i] ? '' : `M${lineX(m, i)} 0v${size.guide}`)).join('')
  const width = Math.ceil(lineX(m, p.depth - 1)) + 1
  return [
    d && Shape(k, { id: `guide:${p.id}`, width, height: size.guide, alt: '', at: { top: 0, left: 0 }, markup: `<path d="${d}" ${stroke}/>` }),
    ends[p.depth - 1] && (
      <k.Box key={`corner:${p.id}`} position="absolute" top={0} left={0} height={ROW} flexDirection="column">
        <k.Box key={`corner-half:${p.id}`} flexGrow={1} position="relative" overflow="hidden">
          {space_(k, `corner-width:${p.id}`, width)}
          <k.Box position="absolute" top={0} left={0}>
            <k.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size.guide}"><path d="M${lineX(m, p.depth - 1)} 0v${size.guide}" ${stroke}/></svg>`} alt="" width={width} height={size.guide} />
          </k.Box>
        </k.Box>
        <k.Box key={`corner-rest:${p.id}`} flexGrow={1} />
      </k.Box>
    ),
  ]
}

function lead(k: Surface, p: TreeRowProps) {
  const m = metrics(p)
  const to = p.depth === 0 ? colX(m, 0) : p.chevron ? colX(m, p.depth) - m.chevronStop : iconX(m, p.depth) - m.leafStop
  const from = p.depth === 0 ? to : lineX(m, p.depth - 1) - 0.5
  const w = to - from
  return (
    <k.Box key={`elbow-row:${p.id}`} flexDirection="row" alignItems="center" height={ROW} flexShrink={0}>
      {space_(k, `indent:${p.id}`, from)}
      {p.depth > 0 && <k.Svg key={`elbow:${p.id}`} source={`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="1"><path d="M0 0.5H${w}" stroke="${k.tokens.ink.muted}" stroke-width="${k.tokens.size.rule}" fill="none" shape-rendering="crispEdges"/></svg>`} alt="" width={w} height={1} />}
      {!bare(p) && (p.chevron ? colX(m, p.depth) : iconX(m, p.depth)) - to > 0 && space_(k, `chevron:${p.id}`, (p.chevron ? colX(m, p.depth) : iconX(m, p.depth)) - to)}
    </k.Box>
  )
}

function refTarget(k: Surface, p: TreeRowProps) {
  const open = p.ref?.onOpen
  const text = open ? keyText(k, p) : refInline(k, p)
  const scope = scopeOf(`ref:${p.id}`)
  const hovered = k.can.hover && (
    <k.Box key={`ref-hover:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} flexDirection="row" alignItems="center" backgroundColor={k.tokens.color.bar} display="none" hover={{ scope, display: 'flex' }}>
      {keyText(k, p, `ref-hover-text:${p.id}`)}
    </k.Box>
  )
  const target = <k.Box key={`ref-target:${p.id}`} height={ROW} flexDirection="row" alignItems="center" position="relative">{text}{open && hovered}</k.Box>
  if (!open) return target
  return press(k, `ref:${p.id}`, { label: p.ref!.text, onPress: () => open(p.ref!.href) }, target, k.can.hover ? { hover: { scope } } : {})
}

export function desktop(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const narrow = k.breakpoint === 'narrow'
  const inline = !!p.detail && isInline(p) && !narrow
  const base = !!p.base && p.depth === 0
  const m = metrics(p)
  return (
    <k.Box key={p.id} flexDirection="column" flexShrink={0} position="relative" overflow="hidden" hover={{ scope }}>
      {guides(k, p)}
      {p.selected && Shape(k, { id: `selected:${p.id}`, width: 2, height: k.tokens.size.guide, alt: '', at: { top: 0, left: 0 }, markup: `<path d="M1 0v${k.tokens.size.guide}" stroke="${k.tokens.ink.accent}" stroke-width="2" fill="none" shape-rendering="crispEdges"/>` })}
      <k.Box key={`line:${p.id}`} flexDirection="row" alignItems="flex-start" columnGap={p.compact ? 0 : space.gap} minHeight={ROW}>
      <k.Box key={`lead:${p.id}`} flexDirection="row" alignItems="flex-start" flexShrink={0}>
        {lead(k, p)}
        {p.chevron && <k.Box key={`chevron-col:${p.id}`} height={ROW} flexShrink={0} position="relative" alignItems="center" justifyContent="center">
          {space_(k, `chevron-width:${p.id}`, m.col)}
          {chevron(k, p.id, p.chevron.open, '', p.compact)}
          <k.Box key={`chevron-press:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent={p.compact && p.depth === 0 ? 'flex-start' : 'center'}>
            <k.Box key={`chevron-target:${p.id}`} height={ROW} flexShrink={0} position="relative">
              {space_(k, `chevron-width:${p.id}:target`, TARGET)}
              <k.Box position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
                {reach(k, `chevron:${p.id}`, { role: 'disclosure', label: p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`, expanded: p.chevron.open, onPress: p.chevron.onToggle })}
              </k.Box>
            </k.Box>
          </k.Box>
        </k.Box>}
        {p.leading && p.chevron && p.compact && space_(k, `after-chevron:${p.id}`, m.afterCol)}
        {p.leading && <k.Box key={`leading:${p.id}`} height={ROW} flexShrink={0} alignItems="center">{p.leading}</k.Box>}
      </k.Box>
      {p.compact && space_(k, `after-icon:${p.id}`, m.afterIcon)}
      <k.Box key={`name:${p.id}`} flexShrink={1} flexGrow={inline ? 0 : 1} minWidth={inline ? NAME_FLOOR : 0} width={inline ? p.nameWidth : undefined}>
        {(() => {
          const name = <k.Text color={p.selected ? color.accent : undefined}>{p.name}</k.Text>
          const column = !!p.ref && !!p.refWidth
          const title = p.ref && !column ? <k.Text>{refInline(k, p)}{' '}{name}</k.Text> : name
          // The host Button keeps only Text children.
          const press = p.onSelect
            ? <k.Button key={`select:${p.id}`} plain fill role="row" label={p.name} pressed={p.selected} onPress={p.onSelect}>{title}</k.Button>
            : title
          return padded(k, `name:${p.id}`, (
            <k.Box key={`label:${p.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={p.compact ? 0 : space.gap}>
              {column && refColumn(k, p, refTarget(k, p))}
              {column && p.compact ? <k.Box key={`name-gap:${p.id}`} flexDirection="row" alignItems="center">{space_(k, `ref-gap:${p.id}`, GAP)}{press}</k.Box> : press}
              {nameTail(k, p, p.compact ? { gap: GAP, chip: m.chipGap } : undefined)}
            </k.Box>
          ))
        })()}
      </k.Box>
      {inline && p.compact && space_(k, `before-detail:${p.id}`, GAP)}
      {inline && <k.Box key={`detail-inline:${p.id}`} height={ROW} flexShrink={p.nameWidth === undefined ? 1 : 0} flexGrow={1} minWidth={0} flexDirection="row" alignItems="center">{p.detail}</k.Box>}
      {!narrow && p.compact && (p.meta !== undefined || p.reserve?.meta !== false) && space_(k, `before-meta:${p.id}`, GAP)}
      {!narrow && (p.meta !== undefined || p.reserve?.meta !== false) && (
        <k.Box key={`meta:${p.id}`} height={ROW} flexShrink={0} position="relative">
          {space_(k, `meta-width:${p.id}`, p.spacing?.meta ?? META)}
          <k.Box key={`meta-text:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="flex-end">
            {p.meta !== undefined && <k.Text {...type.meta} wrap="truncate-end">{p.meta}</k.Text>}
          </k.Box>
        </k.Box>
      )}
      {p.compact && (p.reveal || p.reserve?.slot !== false) && space_(k, `before-slot:${p.id}`, GAP)}
      {(p.reveal || p.reserve?.slot !== false) && (
        <k.Box key={`slot:${p.id}`} minWidth={SLOT * (p.reveal?.slots ?? 1)} height={ROW} flexShrink={0} alignItems="center" justifyContent="flex-end">
          {p.reveal && Hoverable(k, { id: `reveal:${p.id}`, scope, pinned: p.reveal.pinned || p.selected, children: p.reveal.children })}
        </k.Box>
      )}
      </k.Box>
      {p.detail && !inline && (
        <k.Box key={`detail:${p.id}`} flexDirection="row" minWidth={0}>
          {space_(k, `detail-indent:${p.id}`, (bare(p) ? colX(m, p.depth) : iconX(m, p.depth)) + (p.detailAlign === 'start' ? 0 : 16 + (p.compact ? m.afterIcon : 0)))}
          <k.Box key={`detail-body:${p.id}`} minWidth={0} flexShrink={1} paddingLeft={p.compact || p.detailAlign === 'start' ? 0 : space.gap}>{p.detail}</k.Box>
        </k.Box>
      )}
      {p.detail && !inline && (
        <k.Box key={`detail-end:${p.id}`} height={PAD} flexShrink={0} />
      )}
      {base && rule(k, `base:${p.id}`, k.tokens.ink.muted)}
    </k.Box>
  )
}
