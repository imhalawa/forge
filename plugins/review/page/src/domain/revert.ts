import { type DiffLine, diffLines } from '@imhalawa/veneer/shared/diff-lines'

import type { DiffFile } from './review'

export type Hunk = {
  range: string
  from: number
  to: number
  after: number
  changed: string[]
}

const RANGE = /^@@ [^+]+\+(\d+)[^@]*@@/u
const MOST_LINES = 30
const SAVED = 'A patch that restores it is saved first. Activity shows where.'
const ENDS = {
  added: 'The file is new, so it will be deleted.',
  deleted: 'The deleted file will be brought back.',
  changed: 'All its changes will be discarded.',
}

export const hunksOf = (patch: string): Hunk[] => {
  const hunks: Hunk[] = []
  let at = 0
  for (const line of diffLines(patch)) {
    if ('hunk' in line) {
      const [range, start] = RANGE.exec(line.hunk)!
      hunks.push({ range, from: 0, to: 0, after: 0, changed: [] })
      at = Number(start) - 1
      continue
    }
    const { kind, newLine, text } = line as DiffLine
    at = newLine ?? at
    if (kind === 'ctx') continue

    const hunk = hunks.at(-1)!
    const here = newLine ?? at + 1
    hunk.from = Math.min(hunk.from || here, here)
    hunk.to = Math.max(hunk.to, here)
    hunk.after = at
    hunk.changed.push(`${kind === 'add' ? '+' : '-'}${text}`)
  }
  return hunks
}

export const linesOf = ({ from, to }: Hunk): string => (from === to ? `line ${from}` : `lines ${from} to ${to}`)

const listed = (changed: string[]): string => {
  const left = changed.length - MOST_LINES
  const shown = changed.slice(0, MOST_LINES).join('\n')
  return left > 0 ? `${shown}\nand ${left} more lines` : shown
}

const stagedNote = (hunk?: Hunk): string => {
  const what = hunk ? 'This change is' : 'The file is'
  return `${what} staged, your reviewed mark. It will also be removed from the staged changes.`
}

export const questionOf = ({ path, state, isStaged }: DiffFile, hunk?: Hunk) => {
  const what = hunk
    ? `These lines of ${path}, ${linesOf(hunk)}, will be undone:\n\n${listed(hunk.changed)}`
    : `${path}\n\n${ENDS[state as keyof typeof ENDS] ?? ENDS.changed}`
  const parts = [what, isStaged ? stagedNote(hunk) : '', SAVED]

  return {
    title: hunk ? `Revert one change in ${path}` : `Revert ${path}`,
    text: parts.filter(Boolean).join('\n\n'),
    yes: 'Revert',
  }
}
