import { counted } from './card'
import type { Surface } from '../surface'
import type { ColorRole } from '../tokens'
import type { MeterProps } from '../components/meter/types'

export type Part = { share: number; role: ColorRole }

const num = (n?: number) => (Number.isFinite(n) ? n! : 0)
const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** A count needs its `max` to be finished; a percent's `max` is 1. */
export const done = (p: MeterProps) => {
  const max = p.kind === 'count' ? p.max : p.kind === 'percent' ? p.max ?? 1 : undefined
  return max !== undefined && max > 0 && num(p.value) >= max
}

/** A count is text alone; a time has a bar only when it knows the slowest. */
export const hasBar = (p: MeterProps) => p.kind === 'percent' || p.kind === 'split' || (p.kind === 'time' && p.max !== undefined)

function time(ms: number) {
  if (ms < 999.5) return `${Math.round(ms)}ms`
  if (ms < 59950) return `${(ms / 1000).toFixed(1)}s`
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}m ${s % 60}s`
}

/** Whole units for each share summing to `total`, every non-zero share at least 1 (largest remainder). */
export function alloc(shares: number[], total: number): number[] {
  const out = shares.map(s => (s > 0 ? Math.max(1, Math.floor(s * total)) : 0))
  const order = shares.map((s, i) => ({ i, r: s * total - Math.floor(s * total) })).sort((a, b) => b.r - a.r)
  let sum = out.reduce((n, x) => n + x, 0)
  for (let j = 0; sum < total && order.length; j++, sum++) if (shares[order[j % order.length]!.i]! > 0) out[order[j % order.length]!.i]!++; else sum--
  for (let guard = 0; sum > total && guard < 1000; guard++) {
    const big = out.indexOf(Math.max(...out))
    if (out[big]! <= 1) break
    out[big]!--, sum--
  }
  return out
}

/** What the bar draws: one part (the share) or one per segment. */
export function parts(k: Surface, p: MeterProps): Part[] {
  if (p.kind === 'split') {
    const total = (p.segments ?? []).reduce((n, s) => n + num(s.count), 0) || 1
    return (p.segments ?? []).map(s => ({ share: num(s.count) / total, role: k.tokens.tone[s.tone].text }))
  }
  const max = p.max ?? 1
  return [{ share: max > 0 ? clamp(num(p.value) / max) : 0, role: p.role ?? (p.kind === 'time' ? 'muted' : 'accent') }]
}

/** The figures, one line: `5 / 10`, `40%`, `1.2s`, or the toned counts of a split. */
export function figures(k: Surface, p: MeterProps) {
  const { type } = k.tokens
  const value = num(p.value)
  if (p.kind === 'split') {
    return (
      <k.Box key={`figures:${p.id}`} flexDirection="row" columnGap={k.tokens.space.gap}>
        {(p.segments ?? []).map(s => counted(k, { id: `${p.id}:${s.id}` }, { tone: s.tone, count: num(s.count) }))}
      </k.Box>
    )
  }
  const text = p.kind === 'count' ? `${value} / ${p.max ?? 0}` : p.kind === 'time' ? time(value) : `${Math.floor(parts(k, p)[0]!.share * 100)}%`
  return <k.Text key={`figures:${p.id}`} {...type.meta}>{text}</k.Text>
}

export const label = (k: Surface, p: MeterProps) => p.label && (
  <k.Box key={`label:${p.id}`} width={p.labelWidth} flexShrink={0}><k.Text {...k.tokens.type.label} wrap="truncate-end">{p.label}</k.Text></k.Box>
)
