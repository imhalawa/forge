import { scopeOf } from '../../hover-scope'
import { Hoverable } from '../../primitives/hoverable'
import { Shape } from '../../primitives/shape'
import { rule } from '../../shared/rule'
import { nameTail, refInline } from '../../shared/tree-name'
import type { Surface } from '../../surface'
import type { TreeRowProps } from './types'

// Everything left of the name is laid out in px, not host cells, so the tree lines and the icons share one grid whatever the host's cell width is.
const ELBOW = 8 // every row's elbow: from the parent's line to where this row's chevron column starts
const PITCH = 32 + ELBOW // one level: the line runs under the parent's icon centre (chevron 16 + gap 8 + half icon 8 = 32 from its column), and the child's column starts one elbow later
const INSET = 4
const ROW = 24 / 18 // a one-line row is 24px, with no border: rows touch, so the tree lines run unbroken; a long name wraps and the row grows
const CHEVRON = 16 // px: the column, and the press target's width
const TARGET = 24 // px: the chevron's press target, the full row tall and centred on the column by flex, so it reaches the same distance each side
const STOP = 4 // px: the elbow ends this far before the chevron's slot, on chevron rows and leaf rows alike
const GAP = 8 // px: chevron to icon
const META = 48 // px: the time column
const SLOT = 24 / 8 // 24px, the IconButton: always reserved so the time column lines up
const PAD = (ROW - 1) / 2 // 1/6 line: what centres one line of text in a row. Spaced with a Box height, never padding: the real host rounds a fractional padding down (about 2px of 3.33 at a 20px line), but takes a fractional height exactly

/** One line's worth of breathing room above and below `child`, so a row, a wrapped name and a detail all end the same distance below their last line, at any cell height. */
const padded = (k: Surface, id: string, child: any, extra: Record<string, unknown> = {}) => (
  <k.Box key={`padded:${id}`} flexDirection="column" {...extra}>
    <k.Box key={`pad-top:${id}`} height={PAD} flexShrink={0} />
    {child}
    <k.Box key={`pad-bottom:${id}`} height={PAD} flexShrink={0} />
  </k.Box>
)

/** An empty, invisible box of exactly `width` px: the one way to space by px in a host whose Box spaces by cells. */
const space_ = (k: Surface, id: string, width: number) => (
  <k.Svg key={`pad:${id}`} source={`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="1"/>`} alt="" width={width} height={1} />
)

/** A small chevron: a tight 8-by-5 drawing, centred in its 16px column by flex (the column's width is a spacer; the glyph fills it and centres itself), so its centre is the column's centre and the row's centre whatever the cell size. */
const chevron = (k: Surface, id: string, open: boolean, alt: string) => (
  <k.Box key={`chevron-icon:${id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
    <k.Svg
      source={open
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="5" viewBox="0 0 8 5" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L7.2 0.8"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="5" height="8" viewBox="0 0 5 8" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L0.8 7.2"/></svg>`}
      alt={alt} width={open ? 8 : 5} height={open ? 5 : 8} />
  </k.Box>
)

const lineX = (i: number) => INSET + PITCH * i + CHEVRON + GAP + 7.5 // the level-i parent's icon centre: its column start, the chevron column, the gap, half the icon, less half the 1px line

/** The vertical tree lines: through while an ancestor has later siblings. The last child's own line stops at the middle of the row's first line, where its elbow starts: the row is split into two equal flex halves and the line shows in the top one. A box whose only child is absolute has no size in the real host, so the half holds an in-flow spacer as wide as the drawing. */
function guides(k: Surface, p: TreeRowProps) {
  if (p.depth === 0) return null
  const { size, ink } = k.tokens
  const ends = p.last ?? []
  const stroke = `stroke="${ink.muted}" stroke-width="${size.rule}" fill="none" shape-rendering="crispEdges"`
  const d = Array.from({ length: p.depth }, (_, i) => (ends[i] ? '' : `M${lineX(i)} 0v${size.guide}`)).join('')
  const width = Math.ceil(lineX(p.depth - 1)) + 1
  return [
    d && Shape(k, { id: `guide:${p.id}`, width, height: size.guide, alt: '', at: { top: 0, left: 0 }, markup: `<path d="${d}" ${stroke}/>` }),
    ends[p.depth - 1] && (
      <k.Box key={`corner:${p.id}`} position="absolute" top={0} left={0} height={ROW} flexDirection="column">
        <k.Box key={`corner-half:${p.id}`} flexGrow={1} position="relative" overflow="hidden">
          {space_(k, `corner-width:${p.id}`, width)}
          <k.Box position="absolute" top={0} left={0}>
            <k.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size.guide}"><path d="M${lineX(p.depth - 1)} 0v${size.guide}" ${stroke}/></svg>`} alt="" width={width} height={size.guide} />
          </k.Box>
        </k.Box>
        <k.Box key={`corner-rest:${p.id}`} flexGrow={1} />
      </k.Box>
    ),
  ]
}

/** What comes before the status icon, all in px so it lines up at any cell width: the space to the parent's line, then the elbow, then the chevron column. The icon always starts 24px into the level, with or without a chevron. The elbow is a 1px-high drawing in a one-line row, centred by flex exactly like the icon. It stops STOP px short of what follows: the chevron's column (which holds an 8px glyph with STOP px each side) or, on a leaf, the icon. */
function lead(k: Surface, p: TreeRowProps) {
  const start = INSET + PITCH * p.depth
  const from = p.depth === 0 ? start + CHEVRON + GAP - CHEVRON : lineX(p.depth - 1) - 0.5
  const to = p.chevron || p.depth === 0 ? start + GAP : start + CHEVRON + GAP - STOP
  const w = to - from
  return (
    <k.Box key={`elbow-row:${p.id}`} flexDirection="row" alignItems="center" height={ROW} flexShrink={0}>
      {space_(k, `indent:${p.id}`, p.depth === 0 ? to : from)}
      {p.depth > 0 && <k.Svg key={`elbow:${p.id}`} source={`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="1"><path d="M0 0.5H${w}" stroke="${k.tokens.ink.muted}" stroke-width="${k.tokens.size.rule}" fill="none" shape-rendering="crispEdges"/></svg>`} alt="" width={w} height={1} />}
      {!p.chevron && space_(k, `chevron:${p.id}`, start + CHEVRON + GAP - to)}
    </k.Box>
  )
}

/** 24px high, one grid: chevron column, status icon, name, then time and action slot at the end. A long name wraps instead of truncating. A reason is a second line under the name. Each level steps 40px, laid out in px so the lines match the icons at any cell width: the tree line runs under the parent's icon; tree lines run through the ancestors and elbow into the row. No border, no fill: rows touch, so the tree is one piece. Selection is a 2px accent bar at the row's left edge and an accent name (the row is also `pressed`); hover reveals the action slot. */
export function desktop(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const narrow = k.breakpoint === 'narrow'
  const inline = !!p.detail && !!p.detailInline && !narrow
  const base = !!p.base && p.depth === 0
  return (
    <k.Box key={p.id} flexDirection="column" flexShrink={0} position="relative" overflow="hidden" hover={{ scope }}>
      {guides(k, p)}
      {p.selected && Shape(k, { id: `selected:${p.id}`, width: 2, height: k.tokens.size.guide, alt: '', at: { top: 0, left: 0 }, markup: `<path d="M1 0v${k.tokens.size.guide}" stroke="${k.tokens.ink.accent}" stroke-width="2" fill="none" shape-rendering="crispEdges"/>` })}
      <k.Box key={`line:${p.id}`} flexDirection="row" alignItems="flex-start" columnGap={space.gap} minHeight={ROW}>
      <k.Box key={`lead:${p.id}`} flexDirection="row" alignItems="flex-start" flexShrink={0}>
        {lead(k, p)}
        {p.chevron && <k.Box key={`chevron-col:${p.id}`} height={ROW} flexShrink={0} position="relative" alignItems="center" justifyContent="center">
          {space_(k, `chevron-width:${p.id}`, CHEVRON)}
          {chevron(k, p.id, p.chevron.open, p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`)}
          <k.Box key={`chevron-press:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
            <k.Box key={`chevron-target:${p.id}`} height={ROW} flexShrink={0} position="relative">
              {space_(k, `chevron-width:${p.id}:target`, TARGET)}
              <k.Box position="absolute" top={0} bottom={0} left={0} right={0}>
                <k.Button key={`chevron:${p.id}`} plain fill role="disclosure" label={p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`} expanded={p.chevron.open} onPress={p.chevron.onToggle}><k.Text color="transparent">{'  '}</k.Text></k.Button>
              </k.Box>
            </k.Box>
          </k.Box>
        </k.Box>}
        {p.leading && <k.Box key={`leading:${p.id}`} height={ROW} flexShrink={0} alignItems="center">{p.leading}</k.Box>}
      </k.Box>
      <k.Box key={`name:${p.id}`} flexShrink={1} flexGrow={inline ? 0 : 1} minWidth={0}>
        {(() => {
          const title = p.ref
            ? <k.Text>{refInline(k, p)}{' '}<k.Text color={p.selected ? color.accent : undefined}>{p.name}</k.Text></k.Text>
            : <k.Text color={p.selected ? color.accent : undefined}>{p.name}</k.Text>
          // The host's Button keeps only Text children, so it holds just the title text; the chips and icons after it stay outside.
          const press = p.onSelect
            ? <k.Button key={`select:${p.id}`} plain fill role="row" label={p.name} pressed={p.selected} onPress={p.onSelect}>{title}</k.Button>
            : title
          return padded(k, `name:${p.id}`, (
            <k.Box key={`label:${p.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={space.gap}>
              {press}
              {nameTail(k, p)}
            </k.Box>
          ))
        })()}
      </k.Box>
      {inline && <k.Box key={`detail-inline:${p.id}`} height={ROW} flexShrink={1} flexGrow={1} minWidth={0} flexDirection="row" alignItems="center">{p.detail}</k.Box>}
      {!narrow && (p.meta !== undefined || p.reserve?.meta !== false) && (
        // A fixed px width (a spacer), so it is the same on any host cell; the text sits in it, centred by flex, and truncates inside it.
        <k.Box key={`meta:${p.id}`} height={ROW} flexShrink={0} position="relative">
          {space_(k, `meta-width:${p.id}`, p.spacing?.meta ?? META)}
          <k.Box key={`meta-text:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="flex-end">
            {p.meta !== undefined && <k.Text {...type.meta} wrap="truncate-end">{p.meta}</k.Text>}
          </k.Box>
        </k.Box>
      )}
      {(p.reveal || p.reserve?.slot !== false) && (
        <k.Box key={`slot:${p.id}`} minWidth={SLOT * (p.reveal?.slots ?? 1)} height={ROW} flexShrink={0} alignItems="center" justifyContent="flex-end">
          {p.reveal && Hoverable(k, { id: `reveal:${p.id}`, scope, pinned: p.reveal.pinned || p.selected, children: p.reveal.children })}
        </k.Box>
      )}
      </k.Box>
      {p.detail && !inline && (
        <k.Box key={`detail:${p.id}`} flexDirection="row" minWidth={0} paddingRight={SLOT * (p.reveal?.slots ?? 1)}>
          {space_(k, `detail-indent:${p.id}`, INSET + PITCH * p.depth + CHEVRON + GAP + 16)}
          <k.Box key={`detail-body:${p.id}`} minWidth={0} flexShrink={1} paddingLeft={space.gap}>{p.detail}</k.Box>
        </k.Box>
      )}
      {p.detail && !inline && (
        <k.Box key={`detail-end:${p.id}`} height={PAD} flexShrink={0} />
      )}
      {base && rule(k, `base:${p.id}`, k.tokens.ink.muted)}
    </k.Box>
  )
}
