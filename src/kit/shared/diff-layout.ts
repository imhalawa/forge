import type { DiffView } from '../components/diff/types'
import type { DiffLine, DiffRow, Segment } from './diff-lines'

export type Cell = { kind: DiffLine['kind'] | 'blank'; gutter: string; segments: Segment[] }

export type VisualLine = { row: number; hunk?: string; cells: Cell[]; block?: string; isFirst: boolean }

export type DiffLayout = { lines: VisualLine[]; rowStart: number[]; codeLength: number[]; widths: number[] }

const WRAPPED = '↳'
const SEPARATOR = 1
const TWO_NUMBERS_FROM = 80
const SIGN = { add: '+', del: '-', ctx: ' ' } as const
const BLANK: Cell = { kind: 'blank', gutter: '', segments: [] }

// shortcut: counts code points, not cells, so wide characters overrun; measure cells if such code turns up.
export function wrapSegments(segments: Segment[], width: number): Segment[][] {
  const characters = segments.flatMap(segment => Array.from(segment.text, text => ({ text, isChanged: segment.isChanged })))
  if (width <= 0 || characters.length <= width) return [segments]
  const lookback = Math.max(1, Math.round(width * 0.2))
  const lines: Segment[][] = []
  for (let from = 0; from < characters.length;) {
    let to = Math.min(characters.length, from + width)
    if (to < characters.length) for (let at = to - 1; at >= Math.max(from, to - lookback); at--) if (characters[at]!.text === ' ') { to = at + 1; break }
    const line: Segment[] = []
    for (const { text, isChanged } of characters.slice(from, to)) {
      const last = line.at(-1)
      if (last?.isChanged === isChanged) last.text += text
      else line.push({ text, isChanged })
    }
    lines.push(line)
    from = to
  }
  return lines
}

export const wrapText = (text: string, width: number): string[] =>
  text.split('\n').flatMap(line => wrapSegments([{ text: line, isChanged: false }], width).map(segments => segments.map(segment => segment.text).join('')))

/** Turns rows into screen lines. `blocks` holds the text lines to draw under a row, such as a comment on it. */
export function layoutDiff(rows: DiffRow[], view: DiffView, width: number, blocks: Map<number, string[]> = new Map()): DiffLayout {
  const highest = rows.reduce((most, row) => row.hunk !== undefined ? most : Math.max(most, row.left?.oldLine ?? 0, row.right?.newLine ?? 0), 1)
  const digits = Math.max(2, String(highest).length)
  const isSplit = view === 'split'
  const hasTwoNumbers = !isSplit && width >= TWO_NUMBERS_FROM
  const half = Math.floor((width - SEPARATOR) / 2)
  const widths = isSplit ? [half, width - SEPARATOR - half] : [width]
  const number = (value?: number) => String(value ?? '').padStart(digits)

  const cellsOf = (line: DiffLine | undefined, column: number): Cell[] => {
    if (!line) return []
    const own = isSplit && column === 0 ? line.oldLine : line.newLine ?? line.oldLine
    const numbers = hasTwoNumbers ? `${number(line.oldLine)} ${number(line.newLine)}` : number(own)
    const text = line.segments ?? [{ text: line.text, isChanged: false }]
    return wrapSegments(text, Math.max(1, widths[column]! - numbers.length - 3)).map((segments, index) => ({
      kind: line.kind, segments, gutter: index === 0 ? `${numbers} ${SIGN[line.kind]} ` : `${WRAPPED.padStart(numbers.length)}   `,
    }))
  }

  const lines: VisualLine[] = [], rowStart: number[] = [], codeLength: number[] = []
  rows.forEach((row, index) => {
    rowStart.push(lines.length)
    if (row.hunk !== undefined) lines.push({ row: index, hunk: row.hunk, cells: [], isFirst: true })
    else {
      const columns = isSplit ? [cellsOf(row.left, 0), cellsOf(row.right, 1)] : [cellsOf(row.right ?? row.left, 0)]
      for (let at = 0; at < Math.max(...columns.map(column => column.length)); at++) {
        lines.push({ row: index, cells: columns.map(column => column[at] ?? BLANK), isFirst: at === 0 })
      }
    }
    codeLength.push(lines.length - rowStart[index]!)
    for (const block of blocks.get(index) ?? []) lines.push({ row: index, cells: [], block, isFirst: false })
  })
  return { lines, rowStart, codeLength, widths }
}
