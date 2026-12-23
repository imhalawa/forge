import { diffText } from './diff-text'
import type { KeptComment } from './review-types'
import type { ChangedFile } from './types'

export const isOutdated = (comment: KeptComment, files: ChangedFile[]): boolean => {
  const file = files.find(candidate => candidate.path === comment.path)
  const { line, side = 'new', endLine, code, version } = comment

  if (line === undefined || code === undefined) return version !== undefined && file?.version !== version
  return diffText(file?.patch ?? '', side, line, endLine ?? line) !== code
}
