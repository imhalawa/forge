import { scopeOf } from '../../hover-scope'
import { Hoverable } from '../../primitives/hoverable'
import { Shape } from '../../primitives/shape'
import { inset } from '../../shared/lined'
import { spacer } from '../../shared/spacer'
import { rule } from '../../shared/rule'
import { keyText, nameTail, refColumn, refInline } from '../../shared/tree-name'
import { FILLER, press } from '../../shared/press'
import type { Surface } from '../../surface'
import { isInline } from './types'
import type { TreeRowProps } from './types'

const ELBOW = 8
const PITCH = 32 + ELBOW
const INSET = 4
const ROW = 24 / 18
const CHEVRON = 16
const TARGET = 24
const STOP = 4
const GAP = 8
const NAME_FLOOR = 8
const META = 48
const SLOT = 24 / 8
const PAD = (ROW - 1) / 2 // Box height, not padding: the host rounds fractional padding down (2px of 3.33 at a 20px line) but takes fractional height exactly.

const padded = (k: Surface, id: string, child: any, extra: Record<string, unknown> = {}) =>
  inset(k, id, child, PAD, { wrap: 'padded', top: 'pad-top', bottom: 'pad-bottom' }, extra)

const space_ = spacer

const bare = (p: TreeRowProps) => p.depth === 0 && !p.chevron && p.reserve?.chevron === false

const chevron = (k: Surface, id: string, open: boolean, alt: string) => (
  <k.Box key={`chevron-icon:${id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
    <k.Svg
      source={open
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="5" viewBox="0 0 8 5" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L7.2 0.8"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="5" height="8" viewBox="0 0 5 8" fill="none" stroke="${k.tokens.ink.muted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M0.8 0.8L4 4L0.8 7.2"/></svg>`}
      alt={alt} width={open ? 8 : 5} height={open ? 5 : 8} />
  </k.Box>
)

const lineX = (i: number) => INSET + PITCH * i + CHEVRON + GAP + 7.5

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

function lead(k: Surface, p: TreeRowProps) {
  const start = INSET + PITCH * p.depth
  const from = p.depth === 0 ? start + CHEVRON + GAP - CHEVRON : lineX(p.depth - 1) - 0.5
  const to = p.chevron || p.depth === 0 ? start + GAP : start + CHEVRON + GAP - STOP
  const w = to - from
  return (
    <k.Box key={`elbow-row:${p.id}`} flexDirection="row" alignItems="center" height={ROW} flexShrink={0}>
      {space_(k, `indent:${p.id}`, p.depth === 0 ? to : from)}
      {p.depth > 0 && <k.Svg key={`elbow:${p.id}`} source={`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="1"><path d="M0 0.5H${w}" stroke="${k.tokens.ink.muted}" stroke-width="${k.tokens.size.rule}" fill="none" shape-rendering="crispEdges"/></svg>`} alt="" width={w} height={1} />}
      {!p.chevron && !bare(p) && space_(k, `chevron:${p.id}`, start + CHEVRON + GAP - to)}
    </k.Box>
  )
}

function refTarget(k: Surface, p: TreeRowProps) {
  const open = p.ref?.onOpen
  const text = open ? keyText(k, p) : refInline(k, p)
  const target = <k.Box key={`ref-target:${p.id}`} height={ROW} flexDirection="row" alignItems="center">{text}</k.Box>
  if (!open) return target
  return press(k, `ref:${p.id}`, { label: p.ref!.text, onPress: () => open(p.ref!.href) }, target)
}

export function desktop(k: Surface, p: TreeRowProps) {
  const { color, space, type } = k.tokens
  const scope = scopeOf(p.id)
  const narrow = k.breakpoint === 'narrow'
  const inline = !!p.detail && isInline(p) && !narrow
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
          {chevron(k, p.id, p.chevron.open, '')}
          <k.Box key={`chevron-press:${p.id}`} position="absolute" top={0} bottom={0} left={0} right={0} alignItems="center" justifyContent="center">
            <k.Box key={`chevron-target:${p.id}`} height={ROW} flexShrink={0} position="relative">
              {space_(k, `chevron-width:${p.id}:target`, TARGET)}
              <k.Box position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
                <k.Button key={`chevron:${p.id}`} plain fill role="disclosure" label={p.chevron.open ? `Close ${p.name}` : `Open ${p.name}`} expanded={p.chevron.open} onPress={p.chevron.onToggle}><k.Text color="transparent" wrap="wrap">{FILLER}</k.Text></k.Button>
              </k.Box>
            </k.Box>
          </k.Box>
        </k.Box>}
        {p.leading && <k.Box key={`leading:${p.id}`} height={ROW} flexShrink={0} alignItems="center">{p.leading}</k.Box>}
      </k.Box>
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
            <k.Box key={`label:${p.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={space.gap}>
              {column && refColumn(k, p, refTarget(k, p))}
              {press}
              {nameTail(k, p)}
            </k.Box>
          ))
        })()}
      </k.Box>
      {inline && <k.Box key={`detail-inline:${p.id}`} height={ROW} flexShrink={p.nameWidth === undefined ? 1 : 0} flexGrow={1} minWidth={0} flexDirection="row" alignItems="center">{p.detail}</k.Box>}
      {!narrow && (p.meta !== undefined || p.reserve?.meta !== false) && (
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
          {space_(k, `detail-indent:${p.id}`, INSET + PITCH * p.depth + (bare(p) ? 0 : CHEVRON) + GAP + (p.detailAlign === 'start' ? 0 : 16))}
          <k.Box key={`detail-body:${p.id}`} minWidth={0} flexShrink={1} paddingLeft={p.detailAlign === 'start' ? 0 : space.gap}>{p.detail}</k.Box>
        </k.Box>
      )}
      {p.detail && !inline && (
        <k.Box key={`detail-end:${p.id}`} height={PAD} flexShrink={0} />
      )}
      {base && rule(k, `base:${p.id}`, k.tokens.ink.muted)}
    </k.Box>
  )
}
