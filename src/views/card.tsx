import type { ElementTable, RenderElement } from 'claude-code'

import type { ForgeReport } from '../../types'
import type { Ui } from './band'
import { glyph } from './roles'
import { STATE_ICON } from './nodes'
import { templateCard } from './templates'
import { checkFill, type TemplateName } from './template-fill'

export type CardUi = Ui & { t: Ui['t'] & Pick<ElementTable<'terminal'>, 'Code'> }

type State = NonNullable<ForgeReport['state']>

export const reportState = (report: ForgeReport): State =>
  report.state ?? (report.needsYou ? 'call' : report.kind === 'delivered' ? 'done' : 'building')

export const consequence = (cell: { label: string; then: string }) => `${cell.label} — ${cell.then}`

const VERDICT = /^(pass|passes|passed|ok|fail|fails|failed)\b/iu
const isVerdict = (state: { items: string[] }) => state.items.length === 1 && VERDICT.test(state.items[0]!)
const PASSING_CHECK = /^(pass|passes|passed|ok)\b/iu
export const checks = (report: ForgeReport): { label: string; ok: boolean }[] =>
  (report.sections ?? []).flatMap(state => (isVerdict(state)
    ? [{ label: state.label, ok: PASSING_CHECK.test(state.items[0]!) }] : []))

const checklist = (list: { label: string; ok: boolean }[], ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="checks" flexDirection="column" marginTop={1}>
      {list.map(cell => (
        <Box key={`check:${cell.label}`} flexDirection="row" gap={1}>
          {glyph(cell.ok ? 'check' : 'fail', ui.surface, ui.t)}
          <Text dimColor={cell.ok}>{cell.label}</Text>
        </Box>
      ))}
    </Box>
  )
}

const title = (report: ForgeReport, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="title" flexDirection="row" gap={1}>
      {report.needsYou ? glyph('you', ui.surface, ui.t) : glyph(STATE_ICON[reportState(report)], ui.surface, ui.t)}
      <Text weight="medium">{report.title}</Text>
    </Box>
  )
}

const section = (state: { label: string; items: string[] }, index: number, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key={`section:${index}`} flexDirection="column" marginTop={1}>
      <Text bold>{state.label}</Text>
      {state.items.map(item => <Text>{`• ${item}`}</Text>)}
    </Box>
  )
}

const choices = (list: NonNullable<ForgeReport['choices']>, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="choices" flexDirection="column" marginTop={1}>
      {list.map(cell => <Text>{consequence(cell)}</Text>)}
    </Box>
  )
}

export const card = (report: ForgeReport, ui: CardUi, _full = true): RenderElement =>
  report.template && report.fill && checkFill(report.template, report.fill).length === 0
    ? templateCard(report.template as TemplateName, report.fill, ui)
    : detail(report, ui)

const detail = (report: ForgeReport, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box flexDirection="column">
      {title(report, ui)}
      <Box key="line"><Text>{report.line}</Text></Box>
      {checks(report).length > 0 && checklist(checks(report), ui)}
      {(report.sections ?? []).filter(state => !isVerdict(state)).map((state, index) => section(state, index, ui))}
      {report.choices && report.choices.length > 0 && choices(report.choices, ui)}
    </Box>
  )
}
