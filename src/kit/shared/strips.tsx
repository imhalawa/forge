import type { BudgetProps } from '../components/budget/types'
import type { StatusTimelineProps } from '../components/status-timeline/types'
import type { Surface } from '../surface'
import { PITCH, type Strip } from './plot'

const BLOCK = { up: '✓', degraded: '◐', down: '✕' } as const
const ROLE = { up: 'success', degraded: 'warning', down: 'danger' } as const
const HEIGHT = { up: 6, degraded: 10, down: 16 } as const

export const statusStrip = (k: Surface, p: StatusTimelineProps) => {
  const buckets = Math.max(2, Math.ceil(p.states.length / 2) * 2)
  const states = [...Array(buckets - p.states.length).fill(null), ...p.states] as (StatusTimelineProps['states'][number] | null)[]
  const down = p.states.filter(s => s === 'down').length
  const up = Math.round((1 - down / Math.max(1, p.states.length)) * 100)
  const markup = states.map((s, i) => (s ? `<path d="M${2 + PITCH * i + 0.5} ${9 - HEIGHT[s] / 2}V${9 + HEIGHT[s] / 2}" stroke="${k.tokens.ink[ROLE[s]]}" stroke-width="1" shape-rendering="crispEdges"/>` : '')).join('')
  const strip: Strip = {
    id: p.id, title: p.title, readout: `${up}% up`, readoutRole: down ? 'danger' : 'muted', markup, height: 18, buckets, alt: p.alt,
    xlabels: [...(p.from ? [{ end: 'left' as const, text: p.from }] : []), ...(p.to ? [{ end: 'right' as const, text: p.to }] : [])],
  }
  const cells = Array.from({ length: buckets / 2 }, (_, c) => {
    const two = [states[2 * c], states[2 * c + 1]].filter(Boolean) as (keyof typeof BLOCK)[]
    const worst = two.includes('down') ? 'down' : two.includes('degraded') ? 'degraded' : two.length ? 'up' : null
    return worst ? <k.Text key={`c:${c}`} color={k.tokens.color[ROLE[worst]]}>{BLOCK[worst]}</k.Text> : <k.Text key={`c:${c}`}> </k.Text>
  })
  return { strip, cells, axis: `     ${p.from ?? ''}${' '.repeat(Math.max(1, buckets / 2 - (p.from?.length ?? 0) - (p.to?.length ?? 0)))}${p.to ?? ''}` }
}

export const budgetStrip = (k: Surface, p: BudgetProps) => {
  const buckets = 40
  const width = buckets * PITCH
  const shape = (extra: string) => `<rect x="0.5" y="5.5" width="${width - 1}" height="7" rx="3.5" fill="none" ${extra}/>`
  const clip = `<clipPath id="bgt-${p.id}"><rect x="0" y="0" width="${(width * p.left) / 100}" height="18"/></clipPath>`
  const markup = clip + shape(`stroke="${k.tokens.ink.borderStrong}" stroke-width="1"`) + shape(`stroke="${k.tokens.ink.accent}" stroke-width="1" clip-path="url(#bgt-${p.id})"`)
    + `<path d="M${Math.round((width * p.pace) / 100) + 0.5} 2V16" stroke="${k.tokens.ink.text}" stroke-width="1" shape-rendering="crispEdges"/>`
  const status = p.left >= p.pace ? 'on pace' : 'behind pace'
  const strip: Strip = {
    id: p.id, title: p.title, readout: `${p.left}%, ${status}`, readoutRole: p.left >= p.pace ? 'muted' : 'danger', markup, height: 18, buckets, alt: p.alt,
    xlabels: [{ end: 'left', text: '0' }, { at: (buckets * p.pace) / 100, text: 'pace', role: 'text' }, { end: 'right', text: '100%' }],
  }
  const n = buckets / 2
  const filled = Math.round((n * p.left) / 100)
  const cells = Array.from({ length: n }, (_, i) => <k.Text key={`c:${i}`} color={k.tokens.color[i < filled ? 'accent' : 'muted']}>{i < filled ? '▰' : '▱'}</k.Text>)
  return { strip, cells, axis: `     0${' '.repeat(Math.max(1, Math.round((n * p.pace) / 100) - 5))}pace${' '.repeat(Math.max(1, n - Math.round((n * p.pace) / 100) - 8))}100%` }
}
