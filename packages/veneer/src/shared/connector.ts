import type { ConnectorKind } from '../components/connector/types'

export type Point = [number, number]
export type Dir = 'E' | 'W' | 'N' | 'S'

export const KINDS: Record<ConnectorKind, { role: 'text' | 'danger'; dash?: string; double?: boolean; both?: boolean; cross?: boolean }> = {
  call: { role: 'text' },
  async: { role: 'text', dash: '3 2' },
  both: { role: 'text', both: true },
  replicate: { role: 'text', double: true },
  failing: { role: 'danger', dash: '3 2', cross: true },
}

const heading = ([x1, y1]: Point, [x2, y2]: Point): Dir => (y1 === y2 ? (x2 > x1 ? 'E' : 'W') : y2 > y1 ? 'S' : 'N')

export function route(points: Point[]): Point[] | null {
  const kept = points.filter((p, i) => i === 0 || p[0] !== points[i - 1]![0] || p[1] !== points[i - 1]![1])
  if (kept.length < 2 || kept.some((p, i) => i > 0 && p[0] !== kept[i - 1]![0] && p[1] !== kept[i - 1]![1])) return null
  return kept.filter((p, i) => i === 0 || i === kept.length - 1 || heading(kept[i - 1]!, p) !== heading(p, kept[i + 1]!))
}

export const headings = (path: Point[]) => path.slice(1).map((p, i) => heading(path[i]!, p))

export const longest = (path: Point[]) => {
  const runs = path.slice(1).map((p, i) => ({ from: path[i]!, to: p, length: Math.abs(p[0] - path[i]![0]) + Math.abs(p[1] - path[i]![1]) }))
  return runs.filter(r => r.from[1] === r.to[1]).sort((a, b) => b.length - a.length)[0] ?? null
}

export const bounds = (path: Point[]) => ({
  minCol: Math.min(...path.map(p => p[0])), maxCol: Math.max(...path.map(p => p[0])),
  minRow: Math.min(...path.map(p => p[1])), maxRow: Math.max(...path.map(p => p[1])),
})

const SOLID: Record<string, string> = { E: '─', W: '─', EW: '─', N: '│', S: '│', NS: '│', SW: '┐', NW: '┘', ES: '┌', EN: '└', NSW: '┤', ENS: '├', ESW: '┬', ENW: '┴', ENSW: '┼' }
const DOUBLE: Record<string, string> = { E: '═', W: '═', EW: '═', N: '║', S: '║', NS: '║', SW: '╗', NW: '╝', ES: '╔', EN: '╚', NSW: '╣', ENS: '╠', ESW: '╦', ENW: '╩', ENSW: '╬' }
const ARROW: Record<Dir, string> = { E: '▶', W: '◀', S: '▼', N: '▲' }
const BACK: Record<Dir, string> = { E: '◀', W: '▶', S: '▲', N: '▼' }
const OPPOSITE: Record<Dir, Dir> = { E: 'W', W: 'E', S: 'N', N: 'S' }
const STEP: Record<Dir, Point> = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }

export const lastRun = (path: Point[]) => {
  const runs = path.slice(1).map((p, i) => ({ from: path[i]!, to: p })).filter(r => r.from[1] === r.to[1])
  return runs[runs.length - 1] ?? null
}

export function cells(paths: Point[][], kind: ConnectorKind): Map<string, string> {
  const { dash, double, both, cross } = KINDS[kind]
  const at = new Map<string, Set<Dir>>()
  const join = (c: number, r: number, d: Dir) => at.set(`${c},${r}`, (at.get(`${c},${r}`) ?? new Set()).add(d))
  for (const path of paths) {
    headings(path).forEach((d, i) => {
      const [fc, fr] = path[i]!
      const [tc, tr] = path[i + 1]!
      for (let [c, r] = [fc, fr]; ; c += STEP[d][0], r += STEP[d][1]) {
        if (c !== tc || r !== tr) join(c, r, d)
        if (c !== fc || r !== fr) join(c, r, OPPOSITE[d])
        if (c === tc && r === tr) break
      }
    })
  }
  const out = new Map<string, string>()
  const straight = (dirs: string) => (dirs === 'EW' || dirs === 'E' || dirs === 'W' ? (double ? '═' : dash ? '┄' : '─') : dirs === 'NS' || dirs === 'N' || dirs === 'S' ? (double ? '║' : dash ? '┆' : '│') : null)
  for (const [key, set] of at) {
    const dirs = ['E', 'N', 'S', 'W'].filter(d => set.has(d as Dir)).join('')
    out.set(key, straight(dirs) ?? (double ? DOUBLE : SOLID)[dirs]!)
  }
  for (const path of paths) {
    const turns = headings(path)
    const end = path[path.length - 1]!
    out.set(`${end[0]},${end[1]}`, ARROW[turns[turns.length - 1]!])
    if (both) out.set(`${path[0]![0]},${path[0]![1]}`, BACK[turns[0]!])
    const run = cross ? longest(path) : null
    if (run) out.set(`${Math.round((run.from[0] + run.to[0]) / 2)},${run.from[1]}`, '✕')
  }
  return out
}
