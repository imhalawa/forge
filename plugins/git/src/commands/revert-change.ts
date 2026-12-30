import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf, folderOf } from '../adapters/folder-address'
import { revertChange } from '../adapters/revert'
import type { Settings } from '../settings'

export const about = 'Discards one change in a working folder, after saving a patch that restores it.'
export const input = fields({ path: text, version: text, isStaged: flag }, {
  hunk: { ...text, description: 'The range line of one hunk, such as "@@ -1,3 +1,4 @@". Default: the whole file.' },
})
export const output = fields({ patch: text })
export const timeoutSeconds = 30
export const pageOnly = true

type Input = ValueOf<typeof input>

export default async ({ address, input, core, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  const { patch, original } = await revertChange({ ...input, folder, dataFolder })

  const apply = input.isStaged ? 'apply --index' : 'apply'
  const restore = `git -C "${folder}" ${apply} "${patch}"`
  const exact = original ? ` The file as it was: "${original}"` : ''
  const what = input.hunk ? `one hunk of ${input.path}` : input.path
  const data = { text: `Reverted ${what}. To restore it: ${restore}${exact}` }
  await core.publish({ name: 'change-reverted', address: addressOf(folder), data })
  await core.changed(addressOf(folder))
  return { patch }
}
