import { Divider } from '../components/divider'
import { Icon } from '../primitives/icon'
import type { Surface } from '../surface'
import type { Tone } from '../tokens'
import { Action } from '../components/action'
import type { CardProps } from '../components/card/types'

export const TONE_ICON: Record<Tone, { name: string; glyph: string }> = {
  danger: { name: 'fail', glyph: '✕' }, warning: { name: 'warn', glyph: '!' }, success: { name: 'pass', glyph: '✓' },
  info: { name: 'info', glyph: 'i' }, muted: { name: 'exclude', glyph: '–' },
}

/** The status row: the title (a noun: what is measured), a rule, the counts (an icon and a number each), then the actions at the far end. A narrow site puts the actions on their own row. */
export function header(k: Surface, p: CardProps, title: any) {
  const { space } = k.tokens
  const narrow = k.breakpoint === 'narrow'
  return (
    <k.Box key={`${p.id}-head`} flexDirection="row" alignItems="center" flexWrap={narrow ? 'wrap' : undefined} columnGap={space.gap} rowGap={space.insetY} minHeight={24 / 18}>
      {title}
      {p.counts?.length ? Divider(k, { id: `${p.id}-rule` }) : null}
      {p.counts?.map(c => counted(k, p, c))}
      <k.Box key={`${p.id}-spacer`} flexGrow={1} />
      {actions(k, p)}
    </k.Box>
  )
}

const TONE_NAME: Record<Tone, string> = { danger: 'Failed', warning: 'Warning', success: 'Passed', info: 'Info', muted: 'Skipped' }

/** An icon in its tone and a number. */
export function counted(k: Surface, p: { id: string }, c: { tone: Tone; count: number }) {
  const { color, space, tone } = k.tokens
  const ink = tone[c.tone].text
  const icon = Icon(k, { id: `${p.id}:${c.tone}`, name: TONE_ICON[c.tone].name, alt: TONE_NAME[c.tone], role: c.count === 0 ? 'muted' : ink, glyph: TONE_ICON[c.tone].glyph })
  return (
    <k.Box key={`count:${p.id}:${c.tone}`} flexDirection="row" alignItems="center" columnGap={space.insetX} flexShrink={0}>
      {icon}
      <k.Text color={c.count === 0 ? color.muted : undefined}>{c.count}</k.Text>
    </k.Box>
  )
}

/** Problems-panel rows, aligned in columns: tone icon, the message on one truncated line, then the rule id and where it is, dim, a rule between them. A narrow site moves the id and place under the message. */
export function issues(k: Surface, p: CardProps) {
  const { color, space, type, tone } = k.tokens
  const t = p.tone ?? 'danger'
  const narrow = k.breakpoint === 'narrow'
  return (p.issues ?? []).map(i => {
    const icon = Icon(k, { id: `issue:${p.id}:${i.id}`, name: TONE_ICON[t].name, alt: t, role: tone[t].text, glyph: TONE_ICON[t].glyph })
    const message = <k.Box key={`msg:${p.id}:${i.id}`} flexGrow={1} flexShrink={1} minWidth={0}><k.Text wrap="truncate-end">{i.message}</k.Text></k.Box>
    if (narrow) {
      return (
        <k.Box key={`issue:${p.id}:${i.id}`} flexDirection="row" alignItems="flex-start" columnGap={space.gap} minWidth={0}>
          {icon}
          <k.Box key={`stack:${p.id}:${i.id}`} flexDirection="column" flexShrink={1} minWidth={0}>
            {message}
            <k.Box key={`meta:${p.id}:${i.id}`} flexDirection="row" columnGap={space.gap} minWidth={0}>
              <k.Text {...type.meta} color={color.muted}>{i.code}</k.Text>
              {i.where && <k.Text {...type.meta} color={color.muted} wrap="truncate-end">{i.where}</k.Text>}
            </k.Box>
          </k.Box>
        </k.Box>
      )
    }
    return (
      <k.Box key={`issue:${p.id}:${i.id}`} flexDirection="row" alignItems="flex-start" columnGap={space.gap} minWidth={0}>
        {icon}
        {message}
        <k.Box key={`code:${p.id}:${i.id}`} width={9} flexShrink={0} justifyContent="flex-end"><k.Text {...type.meta} dimColor={false} color={color.muted}>{i.code}</k.Text></k.Box>
        {Divider(k, { id: `rule:${p.id}:${i.id}` })}
        <k.Box key={`where:${p.id}:${i.id}`} width={14} flexShrink={0}><k.Text {...type.meta} wrap="truncate-end">{i.where ?? ''}</k.Text></k.Box>
      </k.Box>
    )
  })
}

/** Actions in a row; the first (or the one marked) is primary. */
function actions(k: Surface, p: CardProps) {
  const { space } = k.tokens
  const list = p.actions ?? []
  const lead = list.findIndex(a => a.primary)
  return list.length > 0 && (
    <k.Box key={`${p.id}-actions`} flexDirection="row" columnGap={space.gap} flexShrink={0}>
      {list.map((a, i) => Action(k, { id: a.id, label: a.label, onPress: a.onPress, icon: a.icon, primary: i === (lead < 0 ? 0 : lead) }))}
    </k.Box>
  )
}
