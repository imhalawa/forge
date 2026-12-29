import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { readDiff as readFolderDiff } from '../adapters/diff-reader'
import { folderOf } from '../adapters/folder-address'
import type { Settings } from '../settings'

const file = fields(
  { path: text, state: oneOf('added', 'changed', 'deleted', 'renamed') },
  { from: text, additions: number, deletions: number, isStaged: flag, version: text, patch: text, isBinary: flag },
)

export const about = 'The changed files of a working folder.'
export const input = fields({}, {
  path: { ...text, description: 'Only this file, relative to the working folder.' },
  base: { ...text, description: 'Branch or commit to compare with. Default: HEAD.' },
  isWhole: { ...flag, description: 'Set to true to get whole files instead of changed lines only.' },
})
export const output = fields({ files: list(file) }, { base: text, isCut: flag })
export const timeoutSeconds = 30
export const forAgents = true

type Input = ValueOf<typeof input>

export default async ({ address, input, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  return readFolderDiff({ folder, dataFolder, base: input.base, path: input.path, isWhole: input.isWhole })
}
