import { type DiffLine, diffLines } from '@imhalawa/veneer/shared/diff-lines'

import type { Side } from './review'

export type Sides = { original: string; modified: string; changed: Record<Side, number[]> }

const CONTEXT_LINES = 3

export const sidesOf = (patch: string): Sides => {
  const lines = diffLines(patch).filter((line): line is DiffLine => !('hunk' in line))
  const textOf = (dropped: DiffLine['kind']) =>
    lines.filter(line => line.kind !== dropped).map(line => line.text).join('\n')
  const changed: Sides['changed'] = { old: [], new: [] }
  let lastOld = 0
  let lastNew = 0
  for (const line of lines) {
    lastOld = line.oldLine ?? lastOld
    lastNew = line.newLine ?? lastNew
    if (line.kind === 'ctx') continue
    changed.old.push(lastOld)
    changed.new.push(lastNew)
  }
  return { original: textOf('add'), modified: textOf('del'), changed }
}

export const isShownFolded = ({ changed }: Sides, side: Side, line: number): boolean =>
  changed[side].some(at => Math.abs(at - line) <= CONTEXT_LINES)

const trimmed = (text: string): string => text.split('\n').map(line => line.trim()).join('\n')

export const isOnlySpacing = ({ original, modified }: Pick<Sides, 'original' | 'modified'>): boolean =>
  original !== modified && trimmed(original) === trimmed(modified)
