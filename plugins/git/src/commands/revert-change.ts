import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf, folderOf } from '../adapters/folder-address'
import { revertChange } from '../adapters/revert'
import type { Settings } from '../settings'

export const about = 'Discards one change in a working folder, after saving a patch that restores it.'
export const input = fields({ path: text, version: text, isStaged: flag })
export const output = fields({ patch: text })
export const timeoutSeconds = 30

type Input = ValueOf<typeof input>

export default async ({ address, input, core, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  const { patch } = await revertChange({ ...input, folder, dataFolder })

  const restore = input.isStaged ? 'git apply --index' : 'git apply'
  const data = { text: `Reverted ${input.path}. To restore it: ${restore} "${patch}"` }
  await core.publish({ name: 'change-reverted', address: addressOf(folder), data })
  await core.changed(addressOf(folder))
  return { patch }
}
