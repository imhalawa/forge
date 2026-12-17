import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import { bounds, headings, KINDS, lastRun, longest, route, type Dir, type Point } from '../../shared/connector'
import type { ConnectorProps } from './types'

const CELL = { w: 8, h: 18 }
const ARROW = { length: 6, half: 4.5 }

const vertex = ([c, r]: Point): Point => [c * CELL.w + CELL.w / 2, r * CELL.h + CELL.h]

const ahead: Record<Dir, Point> = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }

function ends(path: Point[], turns: Dir[], both: boolean): Point[] {
  const out = path.map(vertex)
  const first = turns[0]!
  const last = turns[turns.length - 1]!
  const to = out.length - 1
  if (first === 'E' || first === 'W') out[0]![0] -= ahead[first][0] * (CELL.w / 2 - (both ? 1 : 0))
  else if (both) out[0]![1] += ahead[first][1]
  if (last === 'E' || last === 'W') out[to]![0] += ahead[last][0] * (CELL.w / 2 - 1)
  else out[to]![1] -= ahead[last][1]
  return out
}

function offset(path: Point[], turns: Dir[], by: number): Point[] {
  const shift = (d: Dir): Point => (d === 'E' ? [0, by] : d === 'W' ? [0, -by] : d === 'S' ? [-by, 0] : [by, 0])
  const horizontal = (d: Dir) => d === 'E' || d === 'W'
  return path.map((p, i) => {
    if (i === 0) return [p[0] + shift(turns[0]!)[0], p[1] + shift(turns[0]!)[1]]
    if (i === path.length - 1) return [p[0] + shift(turns[i - 1]!)[0], p[1] + shift(turns[i - 1]!)[1]]
    const before = turns[i - 1]!
    const [h, v] = horizontal(before) ? [before, turns[i]!] : [turns[i]!, before]
    return [p[0] + shift(v)[0], p[1] + shift(h)[1]]
  })
}

const arrow = ([x, y]: Point, d: Dir) => {
  const { length: l, half: h } = ARROW
  const wing = d === 'E' ? [[x - l, y - h], [x - l, y + h]] : d === 'W' ? [[x + l, y - h], [x + l, y + h]] : d === 'S' ? [[x - h, y - l], [x + h, y - l]] : [[x - h, y + l], [x + h, y + l]]
  return `M${wing[0]![0]} ${wing[0]![1]}L${x} ${y}L${wing[1]![0]} ${wing[1]![1]}`
}

const flip = (d: Dir): Dir => ({ E: 'W', W: 'E', S: 'N', N: 'S' } as const)[d]
const crisp = (v: number) => (Number.isInteger(v) ? v + 0.5 : v)
const tip = ([x, y]: Point): Point => [crisp(x), crisp(y)]
const trace = (pts: Point[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${crisp(x)} ${crisp(y)}`).join('')

export function desktop(k: Surface, p: ConnectorProps) {
  const kind = p.kind ?? 'call'
  const spec = KINDS[kind]
  const drawn = [{ points: p.points, label: p.label }, ...(p.branches ?? [])].flatMap(b => {
    const path = route(b.points)
    return path ? [{ path, label: b.label }] : []
  })
  if (!drawn.length) return null
  const all = drawn.flatMap(d => d.path)
  const { minCol, maxCol, minRow, maxRow } = bounds(all)
  const width = (maxCol - minCol + 1) * CELL.w
  const height = (maxRow - minRow + 2) * CELL.h
  const marks = drawn.map(({ path }) => {
    const turns = headings(path)
    const px = ends(path, turns, !!spec.both).map(([x, y]) => [x - minCol * CELL.w, y - minRow * CELL.h] as Point)
    const lines = (spec.double ? [-2, 2].map(by => offset(px, turns, by)) : [px]).map(l => `<path d="${trace(l)}"/>`).join('')
    const last = turns[turns.length - 1]!
    const run = spec.cross ? longest(path) : null
    const mx = run && Math.round(((run.from[0] + run.to[0]) / 2 - minCol) * CELL.w + CELL.w / 2)
    const my = run && (run.from[1] - minRow) * CELL.h + CELL.h
    return lines
      + `<path d="${arrow(tip(px[px.length - 1]!), last)}" stroke-dasharray="none"/>`
      + (spec.both ? `<path d="${arrow(tip(px[0]!), flip(turns[0]!))}" stroke-dasharray="none"/>` : '')
      + (run ? `<path d="M${mx! - 4} ${my! - 3.5}L${mx! + 4} ${my! + 4.5}M${mx! + 4} ${my! - 3.5}L${mx! - 4} ${my! + 4.5}" stroke-dasharray="none"/>` : '')
  }).join('')
  const markup = `<g stroke="${k.tokens.ink[spec.role]}" stroke-width="1" fill="none" stroke-linecap="butt" stroke-linejoin="round"${spec.dash ? ` stroke-dasharray="${spec.dash}"` : ''}>${marks}</g>`
  const alt = p.alt ?? `${kind} connector${p.label ? `, ${p.label}` : ''}`
  const labels = drawn.flatMap(d => {
    const run = lastRun(d.path)
    return d.label && run ? [{ text: d.label, col: Math.min(run.from[0], run.to[0]) + 1, row: run.from[1] - 0.5 }] : []
  })
  return (
    <k.Box key={`connector:${p.id}`} position="absolute" left={0} top={0}>
      {Shape(k, { id: `connector:${p.id}`, width, height, alt, markup, at: { left: minCol, top: minRow } })}
      {labels.map(l => (
        <k.Box key={`connector:${p.id}:label:${l.row}:${l.col}`} position="absolute" left={l.col} top={l.row}>
          <k.Text {...k.tokens.type.caption} color={k.tokens.color[spec.role === 'danger' ? 'danger' : 'muted']}>{l.text}</k.Text>
        </k.Box>
      ))}
    </k.Box>
  )
}
