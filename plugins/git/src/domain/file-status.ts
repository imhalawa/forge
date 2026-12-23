import type { FileState } from './changed-file'

export type StatusEntry = {
  path: string
  inIndex: string
  inFolder: string
}

const UNTRACKED = '??'

export const hasStaged = ({ inIndex }: StatusEntry): boolean => inIndex !== ' ' && inIndex !== '?'

export const hasUnstaged = ({ inFolder }: StatusEntry): boolean => inFolder !== ' '

export const stagedFlag = (entry: StatusEntry | undefined): boolean | undefined => {
  if (!entry || !hasStaged(entry)) return false
  return hasUnstaged(entry) ? undefined : true
}

export const stateOf = (letters: string): FileState => {
  if (letters.includes('D')) return 'deleted'
  if (letters.includes('A') || letters === UNTRACKED) return 'added'
  return 'changed'
}
