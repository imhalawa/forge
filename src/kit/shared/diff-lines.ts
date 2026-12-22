import type { DiffSide, DiffView } from '../components/diff/types'

export type Segment = { text: string; isChanged: boolean }

export type DiffLine = { kind: 'add' | 'del' | 'ctx'; text: string; oldLine?: number; newLine?: number; segments?: Segment[] }

export type DiffRow = { hunk: string } | { hunk?: undefined; left?: DiffLine; right?: DiffLine }

export type LineTarget = { side: DiffSide; line: number }

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/
const WORDS = /\w+|\s+|[^\w\s]/g
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g
// shortcut: a pair of lines longer than this gets no word marks, raise it if real lines need more.
const MOST_WORD_PAIRS = 40_000

const printable = (text: string) => text.replaceAll('\t', '  ').replace(CONTROL, '\ufffd')

/** Reads one file's unified diff. Each hunk's own counts say where it ends, so a deleted line that starts with `--` stays a deleted line. */
export function diffLines(diff: string): (DiffLine | { hunk: string })[] {
  const out: (DiffLine | { hunk: string })[] = []
  let oldLine = 0, newLine = 0, oldLeft = 0, newLeft = 0
  for (const raw of diff.split('\n')) {
    if (oldLeft <= 0 && newLeft <= 0) {
      const hunk = HUNK.exec(raw)
      if (!hunk) continue
      oldLine = Number(hunk[1]); newLine = Number(hunk[3])
      oldLeft = Number(hunk[2] ?? 1); newLeft = Number(hunk[4] ?? 1)
      out.push({ hunk: printable(raw) })
      continue
    }
    const text = printable(raw.slice(1).replace(/\r$/, ''))
    if (raw[0] === '+') { out.push({ kind: 'add', text, newLine: newLine++ }); newLeft-- }
    else if (raw[0] === '-') { out.push({ kind: 'del', text, oldLine: oldLine++ }); oldLeft-- }
    else if (raw[0] !== '\\') { out.push({ kind: 'ctx', text, oldLine: oldLine++, newLine: newLine++ }); oldLeft--; newLeft-- }
  }
  markWords(out)
  return out
}

/** The text of a range of lines on one side, or undefined when the diff no longer shows every one of them. */
export function diffText(diff: string, side: DiffSide, start: number, end: number): string | undefined {
  const lines = diffLines(diff).filter((line): line is DiffLine => !('hunk' in line)).filter(line => {
    const at = side === 'old' ? line.oldLine : line.newLine
    return at !== undefined && at >= start && at <= end
  })
  return lines.length === end - start + 1 ? lines.map(line => line.text).join('\n') : undefined
}

export function wordDiff(before: string, after: string): [Segment[], Segment[]] | undefined {
  const old = before.match(WORDS) ?? []
  const now = after.match(WORDS) ?? []
  if (old.length * now.length > MOST_WORD_PAIRS) return undefined
  const shared = Array.from({ length: old.length + 1 }, () => new Array<number>(now.length + 1).fill(0))
  for (let i = old.length - 1; i >= 0; i--) for (let j = now.length - 1; j >= 0; j--) {
    shared[i]![j] = old[i] === now[j] ? shared[i + 1]![j + 1]! + 1 : Math.max(shared[i + 1]![j]!, shared[i]![j + 1]!)
  }
  const left: Segment[] = [], right: Segment[] = []
  let i = 0, j = 0
  while (i < old.length || j < now.length) {
    if (i < old.length && j < now.length && old[i] === now[j]) { add(left, old[i++]!, false); add(right, now[j++]!, false) }
    else if (j >= now.length || (i < old.length && shared[i + 1]![j]! >= shared[i]![j + 1]!)) add(left, old[i++]!, true)
    else add(right, now[j++]!, true)
  }
  return [left, right]
}

function add(segments: Segment[], text: string, isChanged: boolean) {
  const last = segments.at(-1)
  if (last?.isChanged === isChanged) last.text += text
  else segments.push({ text, isChanged })
}

function markWords(lines: (DiffLine | { hunk: string })[]) {
  let removed: DiffLine[] = [], added: DiffLine[] = []
  const pair = () => {
    for (let i = 0; i < Math.min(removed.length, added.length); i++) {
      const words = wordDiff(removed[i]!.text, added[i]!.text)
      if (words) [removed[i]!.segments, added[i]!.segments] = words
    }
    removed = []; added = []
  }
  for (const line of lines) {
    if (!('hunk' in line) && line.kind === 'del') { if (added.length) pair(); removed.push(line) }
    else if (!('hunk' in line) && line.kind === 'add') added.push(line)
    else pair()
  }
  pair()
}

/** Unified: one line a row, on the side its number belongs to. Split: each run of deletions beside the additions that replace it. */
export function diffRows(lines: (DiffLine | { hunk: string })[], view: DiffView): DiffRow[] {
  if (view === 'unified') return lines.map(line => ('hunk' in line ? line : line.kind === 'del' ? { left: line } : { right: line }))
  const rows: DiffRow[] = []
  let removed: DiffLine[] = [], added: DiffLine[] = []
  const flush = () => {
    for (let i = 0; i < Math.max(removed.length, added.length); i++) rows.push({ left: removed[i], right: added[i] })
    removed = []; added = []
  }
  for (const line of lines) {
    if ('hunk' in line) { flush(); rows.push(line) }
    else if (line.kind === 'del') { if (added.length) flush(); removed.push(line) }
    else if (line.kind === 'add') added.push(line)
    else { flush(); rows.push({ left: line, right: line }) }
  }
  flush()
  return rows
}

export const lineAt = (row: DiffRow | undefined, side: DiffSide): number | undefined =>
  !row || row.hunk !== undefined ? undefined : side === 'old' ? row.left?.oldLine : row.right?.newLine

/** The lines a selection comments on: on one side only (unified takes the new side when the selection has any), and in the cursor's own hunk. */
export function targetOf(rows: DiffRow[], view: DiffView, side: DiffSide, anchor: number, cursor: number): { side: DiffSide; start: number; end: number } | undefined {
  const selected = rows.slice(Math.min(anchor, cursor), Math.max(anchor, cursor) + 1)
  const isHunk = (row: DiffRow) => row.hunk !== undefined
  const firstHunk = selected.findIndex(isHunk)
  const picked = anchor <= cursor ? selected.slice(selected.findLastIndex(isHunk) + 1) : selected.slice(0, firstHunk < 0 ? undefined : firstHunk)
  for (const wanted of view === 'split' ? [side] : (['new', 'old'] as const)) {
    const numbers = picked.map(row => lineAt(row, wanted)).filter(line => line !== undefined)
    if (numbers.length) return { side: wanted, start: numbers[0]!, end: numbers.at(-1)! }
  }
  return undefined
}
