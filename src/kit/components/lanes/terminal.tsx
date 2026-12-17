import type { Surface } from '../../surface'
import type { LanesProps } from './types'

type Cell = { glyph: string; role?: 'accent' | 'danger'; dim?: boolean }

export function terminal(k: Surface, p: LanesProps) {
  const { color, type } = k.tokens
  const cols = p.cols ?? 30
  const rows = p.lanes.map((name, lane) => {
    const cells: Cell[] = Array.from({ length: cols }, () => ({ glyph: '┈', dim: true }))
    for (const s of p.spans.filter(s => s.lane === lane)) for (let c = s.from; c <= s.to && c < cols; c++) cells[c] = { glyph: '━', role: s.role ?? 'accent' }
    for (const q of (p.points ?? []).filter(q => q.lane === lane)) if (q.at < cols) cells[q.at] = { glyph: String(q.n), role: q.role ?? 'accent' }
    const runs = cells.reduce<{ text: string; role?: Cell['role']; dim?: boolean }[]>((out, c) => {
      const last = out[out.length - 1]
      if (last && last.role === c.role && last.dim === c.dim) last.text += c.glyph
      else out.push({ text: c.glyph, role: c.role, dim: c.dim })
      return out
    }, [])
    return (
      <k.Box key={`lane:${name}`} flexDirection="row" columnGap={1}>
        <k.Box width={p.labelWidth ?? 8} flexShrink={0}><k.Text {...type.meta} wrap="truncate-end">{name}</k.Text></k.Box>
        <k.Text>{runs.map((r, i) => <k.Text key={`run:${i}`} color={r.role && color[r.role]} dimColor={r.dim}>{r.text}</k.Text>)}</k.Text>
      </k.Box>
    )
  })
  return <k.Box key={`lanes:${p.id}`} flexDirection="column">{rows}</k.Box>
}
