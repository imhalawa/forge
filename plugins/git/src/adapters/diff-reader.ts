import { Problem } from '@imhalawa/forge-sdk'

import { commitOf } from './branches'
import { readChanges } from './changed-files'
import { checkedName, insideFolder } from './folder-address'

type Question = {
  folder: string
  dataFolder: string
  base?: string
  path?: string
  isWhole?: boolean
}

const PATCH_LIMIT = 400_000

export const readDiff = async ({ folder, dataFolder, base, path, isWhole }: Question) => {
  if (path) insideFolder(folder, path)
  if (base && !(await commitOf(folder, checkedName(base)))) {
    throw new Problem('refused', `There is no commit or branch named ${base}.`)
  }

  const found = await readChanges({ folder, dataFolder, base, path, isWhole })
  let isCut = false

  const files = found.map(file => {
    if (!file.patch || JSON.stringify(file.patch).length <= PATCH_LIMIT) return file

    isCut = true
    return { ...file, patch: undefined }
  })
  return { files, base, isCut }
}
