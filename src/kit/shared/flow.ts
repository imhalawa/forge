import { KINDS } from './connector'
import type { ConnectorKind } from '../components/connector/types'
import type { Surface } from '../surface'

export const STEP_COLS = 10

export const TERMINAL_ARROW: Record<ConnectorKind, string> = {
  call: '──▶', async: '┄┄▶', both: '◀─▶', replicate: '══▶', failing: '┄✕▶',
}

export const ARROW = { width: 24, height: 28 }

export function arrowMarkup(k: Surface, kind: ConnectorKind) {
  const spec = KINDS[kind]
  const { width: w } = ARROW
  const y = 14.5
  const lines = (spec.double ? [y - 2, y + 2] : [y]).map(yy => `<path d="M0 ${yy}H${w - 1}"/>`).join('')
  const head = `<path d="M${w - 7} ${y - 4.5}L${w - 1} ${y}L${w - 7} ${y + 4.5}" stroke-dasharray="none"/>`
  const tail = spec.both ? `<path d="M7 ${y - 4.5}L1 ${y}L7 ${y + 4.5}" stroke-dasharray="none"/>` : ''
  const cross = spec.cross ? `<path d="M8 10.5L16 18.5M16 10.5L8 18.5" stroke-dasharray="none"/>` : ''
  return `<g stroke="${k.tokens.ink[spec.role]}" stroke-width="1" fill="none" stroke-linecap="butt" stroke-linejoin="round"${spec.dash ? ` stroke-dasharray="${spec.dash}"` : ''}>${lines}${head}${tail}${cross}</g>`
}
