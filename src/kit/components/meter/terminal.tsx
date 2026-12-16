import type { Surface } from '../../surface'
import { alloc, done, figures, hasBar, label, parts } from '../../shared/meter'
import type { MeterProps } from './types'

/** One line: label, a `█░` bar of `size.bar.cells` (wide only; a split is one toned run per segment), then the figures. Finished is a `●` in place of both. */
export function terminal(k: Surface, p: MeterProps) {
  const { color, size, space } = k.tokens
  const all = parts(k, p)
  const cells = size.bar.cells
  const sizes = p.kind === 'split' ? alloc(all.map(s => s.share), cells) : all.map(s => Math.floor(cells * s.share))
  const runs = all.map((s, i) => ({ n: sizes[i]!, role: s.role }))
  const rest = Math.max(0, cells - runs.reduce((n, r) => n + r.n, 0))
  const bar = (
    <k.Text key={`bar:${p.id}`}>
      {runs.map((r, i) => <k.Text key={`run:${i}`} color={color[r.role]}>{'█'.repeat(r.n)}</k.Text>)}
      {p.kind !== 'split' && <k.Text key="rest" dimColor>{'░'.repeat(rest)}</k.Text>}
    </k.Text>
  )
  const finished = done(p)
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="center" columnGap={space.gap}>
      {label(k, p)}
      {k.breakpoint === 'wide' && hasBar(p) && !finished && bar}
      {finished ? <k.Text key={`done:${p.id}`} color={color.success}>●</k.Text> : figures(k, p)}
    </k.Box>
  )
}
