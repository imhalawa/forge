import type { Versions } from './approval'
import type { ChangedFile } from './changed-file'

export type SummarizedFile = {
  path: string
  line: string
}

export type SummaryGroup = {
  name: string
  files: SummarizedFile[]
}

export type Summary = {
  what: string
  why: string
  flow?: string
  groups: SummaryGroup[]
}

export const versionsIn = (files: ChangedFile[]): Versions =>
  Object.fromEntries(files.map(({ path, version }) => [path, version ?? '']))

const isSame = (one: Versions, other: Versions): boolean =>
  Object.keys(one).length === Object.keys(other).length
  && Object.entries(one).every(([path, version]) => other[path] === version)

export const shownSummary = (kept: (Summary & { versions: Versions }) | undefined, files: ChangedFile[]) => {
  if (!kept) return undefined
  const { versions, ...summary } = kept
  return { ...summary, isOutdated: !isSame(versions, versionsIn(files)) }
}

export const unknownPaths = ({ groups }: Summary, files: ChangedFile[]): string[] => {
  const known = new Set(files.map(file => file.path))
  return groups.flatMap(group => group.files.map(file => file.path)).filter(path => !known.has(path))
}
