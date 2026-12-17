import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import type { SparklineProps } from './types'

const PAD = 3

/** A 1.5px line over the values, runs split at gaps, a ring on the last value, the threshold dashed. Strokes only, no area fill. */
export function desktop(k: Surface, p: SparklineProps) {
  const { ink } = k.tokens
  const W = p.width ?? 80
  const H = p.height ?? 24
  const nums = p.values.filter((v): v is number => v !== null)
  if (!nums.length) return Shape(k, { id: `spark:${p.id}`, width: W, height: H, alt: p.alt, markup: '' })
  const hi = Math.max(...nums, p.threshold ?? -Infinity)
  const lo = Math.min(...nums, p.threshold ?? Infinity)
  const x = (i: number) => (p.values.length < 2 ? W / 2 : PAD + (i / (p.values.length - 1)) * (W - 2 * PAD)).toFixed(1)
  const y = (v: number) => (hi === lo ? H / 2 : PAD + (1 - (v - lo) / (hi - lo)) * (H - 2 * PAD)).toFixed(1)
  const stroke = ink[p.role ?? 'muted']
  const runs: string[][] = [[]]
  p.values.forEach((v, i) => (v === null ? runs.push([]) : runs[runs.length - 1]!.push(`${x(i)},${y(v)}`)))
  const lines = runs.filter(r => r.length > 1).map(r => `<polyline points="${r.join(' ')}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
  const lastAt = p.values.length - 1 - [...p.values].reverse().findIndex(v => v !== null)
  const last = `<circle cx="${x(lastAt)}" cy="${y(p.values[lastAt] as number)}" r="2" fill="none" stroke="${stroke}" stroke-width="1.5"/>`
  const limit = p.threshold === undefined ? '' : `<line x1="${PAD}" x2="${W - PAD}" y1="${y(p.threshold)}" y2="${y(p.threshold)}" stroke="${ink.muted}" stroke-width="1" stroke-dasharray="3 3"/>`
  return Shape(k, { id: `spark:${p.id}`, width: W, height: H, alt: p.alt, markup: limit + lines + last })
}
