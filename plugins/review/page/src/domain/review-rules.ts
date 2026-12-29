import type { Diff, ReviewFile, Side } from './review'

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

export const nextToReview = <File extends ReviewFile>(files: File[], path: string): File | undefined => {
  const at = files.findIndex(file => file.path === path)
  const after = [...files.slice(at + 1), ...files.slice(0, Math.max(at, 0))]
  return after.find(file => !file.isReviewed && file.version !== undefined)
}

export type Held = { diff: Diff; version?: string }

export const isBehind = (held: Held | undefined, latest: Diff | undefined, version?: string): boolean => {
  if (!held) return false
  if (held.version !== version) return true
  return latest !== undefined && latest.files[0]?.patch !== held.diff.files[0]?.patch
}

export const versionsOf = (files: ReviewFile[]) =>
  Object.fromEntries(files.map(file => [file.path, file.version ?? '']))
