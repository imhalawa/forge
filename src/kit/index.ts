import { Action } from './components/action'
import { Avatar } from './components/avatar'
import { Bars } from './components/bars'
import { Card } from './components/card'
import { Chips } from './components/chips'
import { Diff } from './components/diff'
import { Divider } from './components/divider'
import { Dropdown } from './components/dropdown'
import { Field } from './components/field'
import { IconButton } from './components/icon-button'
import { Meter } from './components/meter'
import { Notice } from './components/notice'
import { ScrollArea } from './components/scroll-area'
import { SearchField } from './components/search-field'
import { Section } from './components/section'
import { Lanes } from './components/lanes'
import { Budget } from './components/budget'
import { Chart } from './components/chart'
import { Flow } from './components/flow'
import { Gauge } from './components/gauge'
import { StatusTimeline } from './components/status-timeline'
import { TopList } from './components/top-list'
import { Histogram } from './components/histogram'
import { Percentiles } from './components/percentiles'
import { Level } from './components/level'
import { Waterfall } from './components/waterfall'
import { Connector } from './components/connector'
import { Mark } from './components/mark'
import { Sparkline } from './components/sparkline'
import { StatusBar } from './components/status-bar'
import { Switcher } from './components/switcher'
import { MetricRows } from './components/metric-rows'
import { Tag } from './components/tag'
import { TextLink } from './components/text-link'
import { TextField } from './components/text-field'
import { TreeRow } from './components/tree-row'
import { Trace } from './components/trace'
import { Vendor } from './components/vendor'
import { Cell } from './primitives/cell'
import { Hoverable } from './primitives/hoverable'
import { Icon } from './primitives/icon'
import { Pressable } from './primitives/pressable'
import { Shape } from './primitives/shape'
import { combine, type Defaults, type Layout, type Styled } from './style'
import { surfaceOf, type Options, type Surface, type SurfaceName } from './surface'


export { diffText } from './shared/diff-lines'
export { scopeOf } from './hover-scope'
export { ICONS, ICON_META, NERD_ICONS, RUN_STATES, type IconName } from './icons'
export { PALETTE, TOKENS, type ColorRole, type Tokens, type TokenOverrides, type Tone } from './tokens'
export type { Defaults, Layout, Styled } from './style'
export type { Options, Surface, SurfaceName } from './surface'
export type { Breakpoint, Density, Emphasis } from './tokens'
export type { ActionProps } from './components/action'
export type { AvatarProps, AvatarReview } from './components/avatar'
export type { BarsProps } from './components/bars'
export type { CardAction, CardProps } from './components/card'
export type { Chip, ChipsProps } from './components/chips'
export type { DiffComment, DiffFile, DiffMessage, DiffProps, DiffSide, DiffView } from './components/diff'
export type { DividerProps } from './components/divider'
export type { DropdownOption, DropdownProps } from './components/dropdown'
export type { FieldProps } from './components/field'
export type { SectionProps } from './components/section'
export type { LanePoint, LaneRole, LanesProps, LaneSpan } from './components/lanes'
export type { BudgetProps } from './components/budget'
export type { ChartProps } from './components/chart'
export type { StatusState, StatusTimelineProps } from './components/status-timeline'
export type { TopListItem, TopListProps } from './components/top-list'
export type { FlowProps, FlowStep } from './components/flow'
export type { GaugeProps } from './components/gauge'
export type { HistogramProps } from './components/histogram'
export type { PercentileSeries, PercentilesProps } from './components/percentiles'
export type { LevelProps } from './components/level'
export type { WaterfallProps, WaterfallSpan } from './components/waterfall'
export type { ConnectorBranch, ConnectorKind, ConnectorProps } from './components/connector'
export type { MarkProps, MarkState } from './components/mark'
export type { ShapeName } from './marks/shapes'
export type { SparklineProps } from './components/sparkline'
export type { TextFieldProps } from './components/text-field'
export type { IconButtonProps } from './components/icon-button'
export type { MeterKind, MeterProps, Segment } from './components/meter'
export type { NoticeProps } from './components/notice'
export type { ScrollAreaProps } from './components/scroll-area'
export type { SearchFieldProps } from './components/search-field'
export type { StatusBarProps, StatusItem } from './components/status-bar'
export type { SwitcherOption, SwitcherProps } from './components/switcher'
export type { MetricCount, MetricRow, MetricRowsProps, MetricTrend } from './components/metric-rows'
export type { TagProps } from './components/tag'
export type { TextLinkProps } from './components/text-link'
export type { TreeRowProps } from './components/tree-row'
export type { TraceEntry, TraceKind, TraceProps } from './components/trace'
export type { VendorProps } from './components/vendor'
export type { VendorId } from './vendors'
export type { CellProps } from './primitives/cell'
export type { HoverableProps } from './primitives/hoverable'
export type { IconProps } from './primitives/icon'
export type { PressableProps } from './primitives/pressable'
export type { ShapeProps } from './primitives/shape'

const PARTS = {
  Icon, Shape, Pressable, Hoverable, Cell,
  Tag, Notice, Divider, Card, Meter, StatusBar, ScrollArea,
  Action, Avatar, IconButton, Chips, Switcher, Dropdown, SearchField, TreeRow, Vendor,
  Section, Field, TextField, Sparkline, Level, Mark, Connector, Flow, Chart, Histogram, Gauge, StatusTimeline, Budget, TopList, Percentiles, Waterfall, Bars, Trace, Lanes, TextLink, MetricRows, Diff,
}

type Bound = { [N in keyof typeof PARTS]: (p: Styled<Parameters<(typeof PARTS)[N]>[1]>) => ReturnType<(typeof PARTS)[N]> }

export type Kit = Surface & Bound

export type KitOptions = Options & { components?: Defaults<Bound> }

export function makeKit(ui: any, surface: SurfaceName, options: KitOptions = {}): Kit {
  const { components = {}, ...rest } = options
  const k = surfaceOf(ui, surface, rest)
  const place = (id: string, layout: Layout | undefined, node: any) =>
    layout ? h(k.Box, { key: `layout:${id}`, ...layout }, node) : node
  const bound = Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, (given: any) => {
    const { layout, tokens, ...props } = { ...(components as Record<string, object>)[name], ...given }
    const out = (part as any)(tokens ? surfaceOf(ui, surface, { ...rest, tokens: combine(rest.tokens, tokens) }) : k, props)
    return layout ? place(props.id ?? name, layout, out) : out
  }])) as Bound
  return { ...k, ...bound }
}
