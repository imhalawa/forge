import { Shape } from '../../primitives/shape'
import { ARROW, arrowMarkup, STEP_COLS } from '../../shared/flow'
import type { Surface } from '../../surface'
import { Mark } from '../mark'
import type { FlowProps } from './types'

export function desktop(k: Surface, p: FlowProps) {
  const parts = p.steps.flatMap((s, i) => [
    Mark(k, { id: `${p.id}:${s.id}`, shape: s.shape, label: s.label, state: s.state, alt: s.alt, width: p.width ?? STEP_COLS, compact: true }),
    i < p.steps.length - 1 && Shape(k, { id: `flow:${p.id}:${s.id}`, width: ARROW.width, height: ARROW.height, alt: `${s.link ?? 'call'} to ${p.steps[i + 1]!.label ?? p.steps[i + 1]!.id}`, markup: arrowMarkup(k, s.link ?? 'call') }),
  ])
  return <k.Box key={`flow:${p.id}`} flexDirection="row" alignItems="flex-start" flexWrap="wrap">{parts}</k.Box>
}
