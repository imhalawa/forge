import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { SparklineProps } from './types'

const PAD = 3

export function desktop(k: Surface, p: SparklineProps) {
  const { ink } = k.tokens
  const W = p.width ?? 80
  const H = p.height ?? 24
  const nums = p.values.filter((v): v is number => v !== null)
  if (!nums.length) return Shape(k, { id: `spark:${p.id}`, width: W, height: H, alt: p.alt, markup: '' })
  const [lo, hi] = p.domain ?? [Math.min(...nums, p.threshold ?? Infinity), Math.max(...nums, p.threshold ?? -Infinity)]
  const ratio = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  const x = (i: number) => (p.values.length < 2 ? W / 2 : PAD + (i / (p.values.length - 1)) * (W - 2 * PAD)).toFixed(1)
  const y = (v: number) => (hi === lo ? H / 2 : PAD + (1 - ratio(v)) * (H - 2 * PAD)).toFixed(1)
  const zones = p.zones ?? []
  const reached = (v: number, from: number) => (p.direction === 'below' ? v <= from : v >= from)
  const severity = (v: number) => zones.reduce((top, z, i) => (reached(v, z.from) ? i : top), -1)
  const inkAt = (level: number) => ink[level < 0 ? p.role ?? 'muted' : zones[level]!.role]
  const segments = p.values.flatMap((v, i) => {
    const before = p.values[i - 1]
    if (v === null || before === undefined || before === null) return []
    const stroke = inkAt(Math.max(severity(v), severity(before)))
    return [`<path d="M${x(i - 1)} ${y(before)}L${x(i)} ${y(v)}" fill="none" stroke="${stroke}" stroke-width="${k.tokens.size.stroke}" stroke-linecap="round" stroke-linejoin="round"/>`]
  }).join('')
  const lastAt = p.values.length - 1 - [...p.values].reverse().findIndex(v => v !== null)
  const lastValue = p.values[lastAt] as number
  const level = severity(lastValue)
  const dot = inkAt(level)
  const at = `cx="${x(lastAt)}" cy="${y(lastValue)}"`
  const inPlot = lastValue >= lo && lastValue <= hi
  const last = !inPlot ? '' : level < 0
    ? `<circle ${at} r="2" fill="none" stroke="${dot}" stroke-width="${k.tokens.size.stroke}"/>`
    : `<circle ${at} r="1.75" fill="${dot}"/>` + (zones.length > 1 && level === zones.length - 1 ? `<circle ${at} r="2.75" fill="none" stroke="${dot}" stroke-width="1"/>` : '')
  const limit = p.threshold === undefined ? '' : `<line x1="${PAD}" x2="${W - PAD}" y1="${y(p.threshold)}" y2="${y(p.threshold)}" stroke="${ink.muted}" stroke-width="1" stroke-dasharray="3 3"/>`
  return Shape(k, { id: `spark:${p.id}`, width: W, height: H, alt: p.alt, markup: limit + segments + last })
}
