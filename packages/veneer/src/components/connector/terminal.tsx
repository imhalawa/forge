import { cells, KINDS, lastRun, route } from '../../shared/connector'
import type { Surface } from '../../surface'
import type { ConnectorProps } from './types'

export function terminal(k: Surface, p: ConnectorProps) {
  const drawn = [{ points: p.points, label: p.label }, ...(p.branches ?? [])].flatMap(b => {
    const path = route(b.points)
    return path ? [{ path, label: b.label }] : []
  })
  if (!drawn.length) return null
  const kind = p.kind ?? 'call'
  const color = k.tokens.color[KINDS[kind].role]
  const rows = new Map<number, [number, string][]>()
  for (const [key, glyph] of cells(drawn.map(d => d.path), kind)) {
    const [c, r] = key.split(',').map(Number) as [number, number]
    rows.set(r, [...(rows.get(r) ?? []), [c, glyph]])
  }
  const runs = [...rows].flatMap(([row, found]) => {
    const out: { row: number; col: number; text: string }[] = []
    for (const [c, g] of found.sort((a, b) => a[0] - b[0])) {
      const last = out[out.length - 1]
      if (last && last.col + last.text.length === c) last.text += g
      else out.push({ row, col: c, text: g })
    }
    return out
  })
  const labels = drawn.flatMap(d => {
    const run = lastRun(d.path)
    return d.label && run ? [{ text: d.label, col: Math.min(run.from[0], run.to[0]) + 1, row: run.from[1] - 1 }] : []
  })
  return (
    <k.Box key={`connector:${p.id}`} position="absolute" left={0} top={0}>
      {runs.map(r => (
        <k.Box key={`connector:${p.id}:${r.row}:${r.col}`} position="absolute" left={r.col} top={r.row}>
          <k.Text color={color}>{r.text}</k.Text>
        </k.Box>
      ))}
      {labels.map(l => (
        <k.Box key={`connector:${p.id}:label:${l.row}:${l.col}`} position="absolute" left={l.col} top={l.row}>
          <k.Text color={color}>{l.text}</k.Text>
        </k.Box>
      ))}
    </k.Box>
  )
}
