import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'

import type { Versions } from '../domain/approval'
import type { ChangedFile } from '../domain/changed-file'

type Branch = {
  branch: string
  base?: string
}

type Working = (Branch & { folder: string }) | undefined

export type ReviewedFolder = {
  core: Core
  folder: string
  readFiles: () => Promise<ChangedFile[]>
  readWhole: (path: string) => Promise<ChangedFile | undefined>
  readBranch: () => Promise<Branch>
  allow: (versions: Versions) => Promise<void>
}

export const reviewedFolder = async ({ core, address }: Asked<object, unknown>): Promise<ReviewedFolder> => {
  const working = await core.request<Working>('read-working-folder', { address })
  if (!working) throw new Problem('refused', `${address} is not the root of a Git working folder.`)

  const { folder, branch, base } = working
  const readDiff = async (input: object) => {
    const { files } = await core.request<{ files: ChangedFile[] }>('read-diff', { address, input })
    return files
  }
  return {
    core,
    folder,
    readFiles: () => readDiff({}),
    readWhole: async path => (await readDiff({ path, isWhole: true })).find(file => file.path === path),
    readBranch: async () => ({ branch, base }),
    allow: async versions => {
      await core.request('allow-commit', { address, input: { versions }, commandId: crypto.randomUUID() })
    },
  }
}
