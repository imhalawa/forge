import { STEP_COLS, TERMINAL_ARROW } from '../../shared/flow'
import { KINDS } from '../../shared/connector'
import { FOOTPRINT } from '../../shared/mark'
import type { Surface } from '../../surface'
import { Mark } from '../mark'
import type { FlowProps } from './types'

export function terminal(k: Surface, p: FlowProps) {
  const parts = p.steps.flatMap((s, i) => [
    Mark(k, { id: `${p.id}:${s.id}`, shape: s.shape, label: s.label, state: s.state, alt: s.alt, width: p.width ?? STEP_COLS, compact: true }),
    i < p.steps.length - 1 && (
      <k.Box key={`flow:${p.id}:${s.id}`} height={FOOTPRINT.rows} flexShrink={0}>
        <k.Text color={k.tokens.color[KINDS[s.link ?? 'call'].role]}>{` ${TERMINAL_ARROW[s.link ?? 'call']} `}</k.Text>
      </k.Box>
    ),
  ])
  return <k.Box key={`flow:${p.id}`} flexDirection="row" alignItems="flex-start" flexWrap="wrap">{parts}</k.Box>
}
