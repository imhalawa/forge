import type { BarsProps } from '../components/bars/types'

export const BAR_COLS = 25
export const BAR_ROWS = 3

export function scale(p: BarsProps) {
  const lo = p.domain?.[0] ?? 0
  const hi = p.domain?.[1] ?? Math.max(...p.values, p.limit ?? 0, 1)
  const ratio = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1)))
  const over = (v: number) => p.limit !== undefined && v >= p.limit
  return { ratio, over }
}

export const latest = (p: BarsProps) => p.values.slice(-(p.cols ?? BAR_COLS) * 2)
