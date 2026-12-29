import type { ReviewFile, Side } from './review'

type Read = {
  isBinary?: boolean
  files?: { patch?: string }[]
}
type LineCounts = Record<Side, number>

export const placeAbove = (lines: LineCounts | undefined, side: Side, line?: number): boolean =>
  lines === undefined || line === undefined || line > lines[side]

export const noteOf = ({ isBinary, files }: Read): string | undefined => {
  if (isBinary) return 'A binary file has no lines to show.'
  if (!files) return undefined
  const [file] = files
  if (!file) return 'This file has no change any more.'
  if (file.patch === undefined) return 'This file is too large to show.'
  return file.patch === '' ? 'There are no changed lines to show.' : undefined
}

export const approvable = <File extends ReviewFile>(files: File[]): File[] =>
  files.filter(file => file.version !== undefined)
