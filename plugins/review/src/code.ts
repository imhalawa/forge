import { type Core, Problem } from '../../../packages/sdk/src'
import type { ChangedFile } from './types'

const ADDRESS_PREFIX = 'review:'
const TICKET_KEY = /^([A-Z][A-Z0-9]+-\d+)-/u

export type Workspace = {
  folder: string
  branch: string
  commit: string
  base?: string
}

export const folderOf = (address: string): string => address.slice(ADDRESS_PREFIX.length)

export const gitAddress = (folder: string): string => `git:${folder}`

export const changedFiles = async (core: Core, folder: string): Promise<ChangedFile[]> => {
  const address = gitAddress(folder)
  const { files } = await core.request<{ files: ChangedFile[] }>('read-diff', { address })
  return files
}

export const workspaceOf = async (core: Core, folder: string): Promise<Workspace> => {
  const workspace = await core.request<Workspace | undefined>('read-working-folder', { address: gitAddress(folder) })
  if (workspace) return workspace
  throw new Problem('refused', `${folder} is not a working folder.`)
}

export const ticketOf = (branch: string): string | undefined => {
  const lastPart = branch.split('/').at(-1) ?? ''
  return TICKET_KEY.exec(lastPart)?.[1]
}
