import { Divider } from '../components/divider'
import { TextLink } from '../components/text-link'
import { IconButton } from '../components/icon-button'
import type { MetricRow, MetricRowsProps, MetricTrend } from '../components/metric-rows/types'
import { Icon } from '../primitives/icon'
import { Shape } from '../primitives/shape'
import type { Surface } from '../surface'
import type { ColorRole } from '../tokens'
import { spacer } from './spacer'

// Svg draws only on the desktop; the terminal indents with an empty Box in cells.
const indent = (k: Surface, id: string, px: number) => k.can.draw ? spacer(k, id, px) : <k.Box key={`pad:${id}`} width={px / 8} flexShrink={0} />

const ROW = 24 / 18
const ACTIONS_CELLS = 7
const CHART_CELLS = 12

const ROLE: Record<MetricTrend, ColorRole> = { up: 'danger', down: 'success', flat: 'muted' }
const GLYPH: Record<MetricTrend, string> = { up: '↑', down: '↓', flat: '→' }
const PATH: Record<MetricTrend, string> = {
  up: 'M8 13V3M4 7l4-4 4 4',
  down: 'M8 3v10M4 9l4 4 4-4',
  flat: 'M3 8h10M9 4l4 4-4 4',
}

const countText = (c: MetricRow['count']) => (typeof c === 'string' ? c : c.text)

// Proportional text is wider than one cell a character for some words ('new' is 25px), so every text column keeps one cell spare.
const longest = (rows: readonly MetricRow[], of: (r: MetricRow) => string | undefined) => {
  const n = Math.max(0, ...rows.map(r => of(r)?.length ?? 0))
  return n > 0 ? n + 1 : 0
}

// Every row reads the widest value of the whole list, so the columns line up.
const columns = (rows: readonly MetricRow[]) => ({
  count: longest(rows, r => countText(r.count)),
  label: longest(rows, r => r.label),
  priority: longest(rows, r => r.priority?.text),
  env: longest(rows, r => r.env),
  alert: longest(rows, r => r.alert),
  since: longest(rows, r => r.since),
  chart: rows.some(r => r.chart) ? CHART_CELLS : 0,
  trend: rows.some(r => r.trend),
})
type Columns = ReturnType<typeof columns>

const cell = (k: Surface, id: string, width: number, child: any, end = false, shrink = 0) =>
  width > 0 && <k.Box key={id} width={width} flexShrink={shrink} minWidth={shrink ? 0 : undefined} justifyContent={end ? 'flex-end' : 'flex-start'} alignItems="center">{child}</k.Box>

function arrow(k: Surface, id: string, t: NonNullable<MetricRow['trend']>) {
  const role = ROLE[t.direction]
  return k.can.draw
    ? Shape(k, { id, width: 16, height: 16, alt: t.alt, markup: `<path d="${PATH[t.direction]}" stroke="${k.tokens.ink[role]}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` })
    : <k.Text key={id} color={k.tokens.color[role]}>{GLYPH[t.direction]}</k.Text>
}

function chevron(k: Surface, r: MetricRow) {
  if (!r.chevron) return <k.Box key={`chevron:${r.id}`} width={3} flexShrink={0} />
  const { open, onToggle } = r.chevron
  const alt = `${open ? 'Close' : 'Open'} ${r.label}`
  return k.can.draw
    ? IconButton(k, { id: `chevron:${r.id}`, icon: open ? 'chevron-down' : 'chevron-right', alt, onPress: onToggle })
    : <k.Button key={`chevron:${r.id}`} plain label={alt} onPress={onToggle}><k.Text dimColor>{open ? '▾ ' : '▸ '}</k.Text></k.Button>
}

const text = (k: Surface, s: string | undefined, role?: ColorRole) => s ? <k.Text {...(k.can.draw ? k.tokens.type.caption : {})} {...(role ? { color: k.tokens.color[role] } : {})} wrap="truncate-end">{s}</k.Text> : null

// A linked count opens its address and stays right-aligned in its column.
const count = (k: Surface, r: MetricRow) => typeof r.count === 'string'
  ? text(k, r.count)
  : TextLink(k, { id: `count:${r.id}`, text: r.count.text, href: r.count.href, onOpen: r.count.onOpen, role: 'info', strong: true })

function line(k: Surface, r: MetricRow, c: Columns, narrow: boolean) {
  const { color } = k.tokens
  const open = !!r.chevron?.open
  const lead = <k.Box key={`lead:${r.id}`} width={2} flexShrink={0} alignItems="center" justifyContent="center">{r.leading}</k.Box>
  const priority = cell(k, `priority:${r.id}`, c.priority + (k.can.draw ? 4 : 2), r.priority && (
    <k.Box flexDirection="row" columnGap={1} alignItems="center">
      {Icon(k, { id: `priority:${r.id}`, name: r.priority.icon, role: r.priority.role })}
      <k.Text {...(k.can.draw ? k.tokens.type.caption : {})} bold color={color[r.priority.role]}>{r.priority.text}</k.Text>
    </k.Box>
  ))
  const since = cell(k, `since:${r.id}`, c.since + (c.trend ? 2 : 0), (
    <k.Box flexDirection="row" columnGap={1} alignItems="center">
      {text(k, r.since, 'muted')}
      {r.trend && arrow(k, `trend:${r.id}`, r.trend)}
    </k.Box>
  ))
  // One chart per row: the mini chart is not drawn while the row shows its own.
  const chart = c.chart > 0 && <k.Box key={`chart:${r.id}`} width={c.chart} flexShrink={0} alignItems="center">{open ? null : r.chart}</k.Box>
  const alert = cell(k, `alert:${r.id}`, c.alert, text(k, r.alert))
  const env = cell(k, `env:${r.id}`, c.env, text(k, r.env, 'muted'))
  const head = [
    chevron(k, r), lead,
    cell(k, `count:${r.id}`, c.count, count(k, r), true),
    cell(k, `label:${r.id}`, c.label, text(k, r.label), false, 1),
    priority,
  ]
  const actions = <k.Box key={`actions:${r.id}`} flexGrow={1} flexShrink={0} flexDirection="row" justifyContent="flex-end" alignItems="center" columnGap={1}>{r.actions}</k.Box>
  const row = (id: string, kids: any[], wrap = false) => <k.Box key={`${id}:${r.id}`} flexDirection="row" alignItems="center" columnGap={1} minHeight={ROW} flexWrap={wrap ? 'wrap' : 'nowrap'}>{kids}</k.Box>
  if (!narrow) return row('line', [...head, env, alert, chart, since, actions])
  const second = [indent(k, `indent:${r.id}`, 24 + 16 + 8), <k.Box key={`wrap:${r.id}`} flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={1} flexShrink={1} flexGrow={1} minWidth={0}>{[env, alert, chart, since]}</k.Box>]
  return (
    <k.Box key={`narrow:${r.id}`} flexDirection="column">
      {row('line', [...head, actions])}
      {row('second', second)}
    </k.Box>
  )
}

// The width one line needs: chevron, icon, every column, the actions and the one-cell gaps between them.
const fits = (k: Surface, c: Columns, available: number) => {
  const parts = [3, 2, c.count, c.label, c.priority + (k.can.draw ? 4 : 2), c.env, c.alert, c.chart, c.since + (c.trend ? 2 : 0), ACTIONS_CELLS].filter(n => n > 0)
  return parts.reduce((a, b) => a + b, 0) + parts.length - 1 <= available
}

export function metricRows(k: Surface, p: MetricRowsProps) {
  const c = columns(p.rows)
  const narrow = k.breakpoint === 'narrow' || !fits(k, c, p.columns ?? k.columns)
  return (
    <k.Box key={`metric-rows:${p.id}`} flexDirection="column">
      {p.rows.map((r, i) => (
        <k.Box key={`metric-row:${r.id}`} flexDirection="column">
          {i > 0 && Divider(k, { id: `divider:${r.id}`, direction: 'horizontal', tone: 'dim' })}
          {line(k, r, c, narrow)}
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
