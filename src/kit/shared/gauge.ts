import type { GaugeProps } from '../components/gauge/types'

export const GAUGE_COLS = 10

export const gaugeOf = (p: GaugeProps) => {
  const max = p.max ?? Math.max(p.limit * 1.5, p.value)
  const ratio = (v: number) => Math.min(1, Math.max(0, v / max))
  return { role: p.role ?? (p.value >= p.limit ? 'danger' : 'accent'), over: p.value >= p.limit, fill: ratio(p.value), tick: ratio(p.limit), text: `${p.value}${p.unit ? ` ${p.unit}` : ''}` }
}
