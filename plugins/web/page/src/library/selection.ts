import type { DiffSide, DiffView } from '../../../../../src/kit/components/diff/types'
import { diffLines, type DiffRow, diffRows, diffText, targetOf } from '../../../../../src/kit/shared/diff-lines'

export type Place = {
  path: string
  side: DiffSide
  start: number
  end: number
  code: string
  selected?: string
}
export type Rows = { path: string; from: number; to: number; side: DiffSide }
export type Picked = Rows & { selected: string; x: number; y: number }

const parsed = new Map<string, DiffRow[]>()
const MOST_PARSED = 200

export const rowsOf = (diff: string, view: DiffView): DiffRow[] => {
  const key = `${view}\n${diff}`
  const known = parsed.get(key)
  if (known) return known
  if (parsed.size >= MOST_PARSED) parsed.clear()
  const rows = diffRows(diffLines(diff), view)
  parsed.set(key, rows)
  return rows
}

export const placeOf = (rows: Rows, diff: string, view: DiffView, selected?: string): Place | undefined => {
  const { path, from, to, side } = rows
  const target = targetOf(rowsOf(diff, view), view, side, from, to)
  const code = target && diffText(diff, target.side, target.start, target.end)
  if (!target || code === undefined) return undefined
  const isPart = selected && code.includes(selected) && selected !== code.trim()
  return { path, ...target, code, ...(isPart ? { selected } : {}) }
}

const cellOf = (node: Node | null) => {
  const element = node instanceof Element ? node : node?.parentElement
  return element?.closest<HTMLElement>('[data-row]') ?? undefined
}

const caretOf = (selection: Selection) => {
  const caret = document.createRange()
  caret.setStart(selection.focusNode!, selection.focusOffset)
  const box = caret.getClientRects()[0]
  return box && { x: box.right, y: box.bottom }
}

export const pickedText = (pointer?: { x: number; y: number }): Picked | undefined => {
  const selection = getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return undefined
  const selected = selection.toString().trim()
  const range = selection.getRangeAt(0)
  const file = cellOf(range.startContainer)?.closest<HTMLElement>('[data-file]')
  if (!selected || !file) return undefined
  const column = file.dataset.selecting
  const cells = [...file.querySelectorAll<HTMLElement>('[data-row]')].filter(cell => {
    if (column && cell.dataset.side !== column) return false
    const inside = document.createRange()
    inside.selectNodeContents(cell)
    const startsBeforeEnd = range.compareBoundaryPoints(Range.END_TO_START, inside) < 0
    return startsBeforeEnd && range.compareBoundaryPoints(Range.START_TO_END, inside) > 0
  })
  const first = cells[0]
  const last = cells.at(-1)
  if (!first || !last) return undefined
  const box = range.getBoundingClientRect()
  const { x, y } = pointer ?? caretOf(selection) ?? { x: box.left, y: box.bottom }
  return {
    path: file.dataset.file!,
    side: (column ?? last.dataset.side) as DiffSide,
    from: Number(first.dataset.row),
    to: Number(last.dataset.row),
    selected,
    x: x + scrollX,
    y: y + scrollY,
  }
}
