import { Problem } from '@imhalawa/forge-sdk'

import type { ChangedFile } from './changed-file'
import type { KeptComment } from './comment'
import { diffText } from './diff-text'

export const anchored = (
  comment: KeptComment,
  file: ChangedFile,
  endLine?: number,
  selected?: string,
): KeptComment => {
  const { path, line, side = 'new' } = comment
  const last = endLine ?? line
  if (line === undefined || last === undefined) throw new Problem('invalid-input', 'A line range needs a start line.')

  const isRange = Number.isInteger(line) && Number.isInteger(last) && line > 0 && line <= last
  const code = isRange ? diffText(file.patch ?? '', side, line, last) : undefined
  if (code === undefined) throw new Problem('refused', `Lines ${line} to ${last} are not in the diff of ${path}.`)

  const part = selected?.trim() && selected !== code ? selected : undefined
  return { ...comment, endLine, code, selected: part }
}

export const isOutdated = (comment: KeptComment, files: ChangedFile[]): boolean => {
  const file = files.find(candidate => candidate.path === comment.path)
  const { line, side = 'new', endLine, code, version } = comment

  if (line === undefined || code === undefined) return version !== undefined && file?.version !== version
  return diffText(file?.patch ?? '', side, line, endLine ?? line) !== code
}
