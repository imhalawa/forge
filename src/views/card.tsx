import type { ElementTable, RenderElement } from 'claude-code'

import type { ForgeReport } from '../../types'
import type { Ui } from './band'
import { glyph } from './roles'
import { STATE_ICON } from './nodes'
import { checkFill, templateCard, type TemplateName } from './templates'

export type CardUi = Ui & { t: Ui['t'] & Pick<ElementTable<'terminal'>, 'Code'> }

type State = NonNullable<ForgeReport['state']>

export const stateOf = (r: ForgeReport): State =>
  r.state ?? (r.needsYou ? 'call' : r.kind === 'delivered' ? 'done' : 'building')

export const consequence = (c: { label: string; then: string }) => `${c.label} — ${c.then}`

const VERDICT = /^(pass|passes|passed|ok|fail|fails|failed)\b/iu
const isVerdict = (s: { items: string[] }) => s.items.length === 1 && VERDICT.test(s.items[0]!)
const PASSING_CHECK = /^(pass|passes|passed|ok)\b/iu
export const checks = (r: ForgeReport): { label: string; ok: boolean }[] =>
  (r.sections ?? []).flatMap(s => (isVerdict(s)
    ? [{ label: s.label, ok: PASSING_CHECK.test(s.items[0]!) }] : []))

const checklist = (list: { label: string; ok: boolean }[], ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="checks" flexDirection="column" marginTop={1}>
      {list.map(c => (
        <Box key={`check:${c.label}`} flexDirection="row" gap={1}>
          {glyph(c.ok ? 'check' : 'fail', ui.surface, ui.t)}
          <Text dimColor={c.ok}>{c.label}</Text>
        </Box>
      ))}
    </Box>
  )
}

const title = (r: ForgeReport, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="title" flexDirection="row" gap={1}>
      {r.needsYou ? glyph('you', ui.surface, ui.t) : glyph(STATE_ICON[stateOf(r)], ui.surface, ui.t)}
      <Text weight="medium">{r.title}</Text>
    </Box>
  )
}

const section = (s: { label: string; items: string[] }, i: number, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key={`section:${i}`} flexDirection="column" marginTop={1}>
      <Text bold>{s.label}</Text>
      {s.items.map(item => <Text>{`• ${item}`}</Text>)}
    </Box>
  )
}

const choices = (list: NonNullable<ForgeReport['choices']>, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key="choices" flexDirection="column" marginTop={1}>
      {list.map(c => <Text>{consequence(c)}</Text>)}
    </Box>
  )
}

export const card = (r: ForgeReport, ui: CardUi, _full = true): RenderElement =>
  r.template && r.fill && checkFill(r.template, r.fill).length === 0
    ? templateCard(r.template as TemplateName, r.fill, ui)
    : detail(r, ui)

const detail = (r: ForgeReport, ui: CardUi): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box flexDirection="column">
      {title(r, ui)}
      <Box key="line"><Text>{r.line}</Text></Box>
      {checks(r).length > 0 && checklist(checks(r), ui)}
      {(r.sections ?? []).filter(s => !isVerdict(s)).map((s, i) => section(s, i, ui))}
      {r.choices && r.choices.length > 0 && choices(r.choices, ui)}
    </Box>
  )
}
