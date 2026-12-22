import { Divider } from '../components/divider'
import { TextLink } from '../components/text-link'
import { IconButton } from '../components/icon-button'
import type { MetricGrid, MetricRow, MetricRowsProps, MetricTrend } from '../components/metric-rows/types'
import { Icon } from '../primitives/icon'
import { Shape } from '../primitives/shape'
import type { Surface } from '../surface'
import type { ColorRole } from '../tokens'
import { spacer } from './spacer'

// Svg draws only on the desktop; the terminal indents with an empty Box in cells.
const indent = (k: Surface, id: string, px: number) => k.can.draw ? spacer(k, id, px) : <k.Box key={`pad:${id}`} width={px / 8} flexShrink={0} />

const ROW = 32 / 18
const TREND_CELLS = 2
const ACTIONS_CELLS = 7
const TEXT_ACTIONS_CELLS = 17
const actionsCells = (k: Surface) => k.can.draw ? ACTIONS_CELLS : TEXT_ACTIONS_CELLS
const CHART_CELLS = 12
const MIN_LABEL = 10

const ROLE: Record<MetricTrend, ColorRole> = { up: 'danger', down: 'success', flat: 'muted' }
const GLYPH: Record<MetricTrend, string> = { up: '↑', down: '↓', flat: '→' }
const PATH: Record<MetricTrend, string> = {
  up: 'M8 13V3M4 7l4-4 4 4',
  down: 'M8 3v10M4 9l4 4 4-4',
  flat: 'M3 8h10M9 4l4 4-4 4',
}

const countText = (c: MetricRow['count']) => (typeof c === 'string' ? c : c.text)

// Proportional text is wider than one cell a character for some words ('new' is 25px), so every text column keeps one cell spare.
const longest = (rows: readonly MetricRow[], of: (r: MetricRow) => string | undefined, spare = 1) => {
  const n = Math.max(0, ...rows.map(r => of(r)?.length ?? 0))
  return n > 0 ? n + spare : 0
}

// A linked count is bold, so its column keeps two spare cells.
const metricGrid = (rows: readonly MetricRow[]): MetricGrid => ({
  count: longest(rows, r => countText(r.count), 2),
  label: longest(rows, r => r.label),
  priority: longest(rows, r => r.priority?.text),
  env: longest(rows, r => r.env),
  alert: longest(rows, r => r.alert),
  since: longest(rows, r => r.since),
  chart: rows.some(r => r.chart) ? CHART_CELLS : 0,
  trend: rows.some(r => r.trend),
  delta: longest(rows, r => r.trend?.delta),
})
type Columns = MetricGrid

const cell = (k: Surface, id: string, width: number, child: any, end = false) =>
  width > 0 && <k.Box key={id} width={width} flexShrink={0} justifyContent={end ? 'flex-end' : 'flex-start'} alignItems="center">{child}</k.Box>

function arrow(k: Surface, id: string, t: NonNullable<MetricRow['trend']>) {
  const role = t.role ?? ROLE[t.direction]
  return k.can.draw
    ? Shape(k, { id, width: 16, height: 16, alt: t.alt, markup: `<path d="${PATH[t.direction]}" stroke="${k.tokens.ink[role]}" stroke-width="${k.tokens.size.stroke}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` })
    : <k.Text key={id} color={k.tokens.color[role]}>{GLYPH[t.direction]}</k.Text>
}

function chevron(k: Surface, r: MetricRow) {
  const slot = (child?: any) => <k.Box key={`chevron-slot:${r.id}`} width={3} flexShrink={0} alignItems="center" justifyContent="center">{child}</k.Box>
  if (!r.chevron) return slot()
  const { open, onToggle } = r.chevron
  const alt = `${open ? 'Close' : 'Open'} ${r.label}`
  return slot(k.can.draw
    ? IconButton(k, { id: `chevron:${r.id}`, icon: open ? 'chevron-down' : 'chevron-right', alt, onPress: onToggle })
    : <k.Button key={`chevron:${r.id}`} plain label={alt} onPress={onToggle}><k.Text dimColor>{open ? '▾ ' : '▸ '}</k.Text></k.Button>)
}

const text = (k: Surface, s: string | undefined, role?: ColorRole) => s ? <k.Text {...(k.can.draw ? k.tokens.type.caption : {})} {...(role ? { color: k.tokens.color[role] } : {})} wrap="truncate-end">{s}</k.Text> : null

const count = (k: Surface, r: MetricRow) => typeof r.count === 'string'
  ? <k.Text {...(k.can.draw ? k.tokens.type.caption : {})}>{r.count}</k.Text>
  : TextLink(k, { id: `count:${r.id}`, text: r.count.text, href: r.count.href, onOpen: r.count.onOpen, role: 'info', strong: true })

const priorityCells = (k: Surface, c: Columns, iconOnly: boolean) => iconOnly ? 3 : c.priority + (k.can.draw ? 4 : 2)

function line(k: Surface, r: MetricRow, c: Columns, narrow: boolean, labelWidth: number, iconOnly: boolean) {
  const { color } = k.tokens
  const open = !!r.chevron?.open
  const lead = <k.Box key={`lead:${r.id}`} width={2} flexShrink={0} alignItems="center" justifyContent="center">{r.leading}</k.Box>
  const priority = cell(k, `priority:${r.id}`, priorityCells(k, c, iconOnly), r.priority && (
    <k.Box flexDirection="row" columnGap={1} alignItems="center">
      {Icon(k, { id: `priority:${r.id}`, name: r.priority.icon, role: r.priority.role, alt: r.priority.text })}
      {!iconOnly && <k.Text {...(k.can.draw ? k.tokens.type.caption : {})} color={color.muted}>{r.priority.text}</k.Text>}
    </k.Box>
  ))
  const since = cell(k, `since:${r.id}`, c.since, text(k, r.since, 'muted'))
  const delta = cell(k, `delta:${r.id}`, c.delta, text(k, r.trend?.delta, r.trend ? r.trend.role ?? ROLE[r.trend.direction] : undefined))
  const trend = cell(k, `trend:${r.id}`, c.trend ? TREND_CELLS : 0, r.trend && arrow(k, `trend-mark:${r.id}`, r.trend))
  const chart = c.chart > 0 && <k.Box key={`chart:${r.id}`} width={c.chart} flexShrink={0} alignItems="center">{open ? null : r.chart ?? text(k, '–', 'muted')}</k.Box>
  const alert = cell(k, `alert:${r.id}`, c.alert, text(k, r.alert))
  const env = cell(k, `env:${r.id}`, c.env, text(k, r.env, 'muted'))
  const start = [chevron(k, r), lead, cell(k, `count:${r.id}`, c.count, count(k, r), true)]
  const label = <k.Box key={`label:${r.id}`} {...(narrow ? {} : { width: labelWidth })} flexGrow={1} flexShrink={1} minWidth={0} alignItems="center">{text(k, r.label)}</k.Box>
  const actions = <k.Box key={`actions:${r.id}`} width={actionsCells(k)} flexShrink={0} flexDirection="row" justifyContent="flex-end" alignItems="center" columnGap={1}>{r.actions}</k.Box>
  const row = (id: string, kids: any[], wrap = false) => <k.Box key={`${id}:${r.id}`} flexDirection="row" alignItems="center" columnGap={1} minHeight={ROW} flexWrap={wrap ? 'wrap' : 'nowrap'}>{kids}</k.Box>
  if (!narrow) return row('line', [...start, label, priority, env, alert, chart, since, trend, delta, actions])
  const has = (id: string, node: any) => node && <k.Box key={`${id}:${r.id}`} flexShrink={0} alignItems="center">{node}</k.Box>
  const second = [
    has('env', text(k, r.env, 'muted')), has('alert', text(k, r.alert)), has('chart', open ? null : r.chart),
    has('since', (r.since || r.trend) && <k.Box flexDirection="row" alignItems="center" columnGap={1}>
      {text(k, r.since, 'muted')}
      {r.trend && arrow(k, `trend-mark:${r.id}`, r.trend)}
      {text(k, r.trend?.delta, r.trend ? r.trend.role ?? ROLE[r.trend.direction] : undefined)}
    </k.Box>),
    ...(k.can.draw ? [] : [actions]),
  ].filter(Boolean)
  return (
    <k.Box key={`narrow:${r.id}`} flexDirection="column">
      {row('line', [...start, label, priority, ...(k.can.draw ? [actions] : [])])}
      {second.length > 0 && <k.Box key={`second:${r.id}`} flexDirection="row" alignItems="center" minHeight={ROW}>{[indent(k, `second-indent:${r.id}`, 24 + 16 + 8), <k.Box key={`second-wrap:${r.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={1} flexShrink={1} flexGrow={1} minWidth={0}>{second}</k.Box>]}</k.Box>}
    </k.Box>
  )
}

const gaps = (parts: number[]) => parts.filter(n => n > 0).reduce((a, b) => a + b + 1, -1)

// The label is the one cell that grows and shrinks, so the row ends at its box's edge even where the host's columns and that box differ.
const layout = (k: Surface, c: Columns) => {
  const priority = priorityCells(k, c, false)
  const rest = (parts: number[]) => gaps([3, 2, c.count, ...parts, actionsCells(k)])
  const one = rest([priority, c.env, c.alert, c.chart, c.since, c.trend ? TREND_CELLS : 0, c.delta])
  const wide = k.breakpoint !== 'narrow' && one + 1 + Math.min(c.label, MIN_LABEL) <= k.columns
  const iconOnly = !wide && k.can.draw
  return { narrow: !wide, labelWidth: k.columns - one - 1, iconOnly }
}

export function metricRows(k: Surface, p: MetricRowsProps) {
  const c = metricGrid([...(p.align ?? []), ...p.rows])
  const { narrow, labelWidth, iconOnly } = layout(k, c)
  return (
    <k.Box key={`metric-rows:${p.id}`} flexDirection="column">
      {p.rows.map((r, i) => (
        <k.Box key={`metric-row:${r.id}`} flexDirection="column">
          {i > 0 && Divider(k, { id: `divider:${r.id}`, direction: 'horizontal', tone: 'dim' })}
          {line(k, r, c, narrow, labelWidth, iconOnly)}
          {r.chevron?.open && r.detail && (
            <k.Box key={`detail:${r.id}`} flexDirection="row">
              {indent(k, `detail-indent:${r.id}`, 24 + 16 + 16)}
              <k.Box flexGrow={1} minWidth={0}>{r.detail}</k.Box>
            </k.Box>
          )}
        </k.Box>
      ))}
    </k.Box>
  )
}
