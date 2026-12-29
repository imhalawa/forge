import { type DiffLine, diffLines } from '@imhalawa/veneer/shared/diff-lines'

export const newSideOf = (patch: string): string =>
  diffLines(patch)
    .filter((line): line is DiffLine => !('hunk' in line) && line.kind !== 'del')
    .map(line => line.text)
    .join('\n')
