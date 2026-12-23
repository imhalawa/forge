import { Problem } from '@imhalawa/forge-sdk'
import { diffText } from './diff-text'
import type { KeptComment } from './review-types'
import type { ChangedFile } from './types'

export const anchored = (
  comment: KeptComment,
  file: ChangedFile,
  endLine?: number,
  selected?: string,
): KeptComment => {
  const { path, line, side = 'new' } = comment
  const last = endLine ?? line
  if (line === undefined || last === undefined) throw new Problem('invalid-input', 'A range needs a first line.')

  const isRange = Number.isInteger(line) && Number.isInteger(last) && line > 0 && line <= last
  const code = isRange ? diffText(file.patch ?? '', side, line, last) : undefined
  if (code === undefined) throw new Problem('refused', `Lines ${line} to ${last} are not in the change to ${path}.`)

  const part = selected?.trim() && selected !== code ? selected : undefined
  return { ...comment, endLine, code, selected: part }
}
