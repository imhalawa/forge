import type { Asked } from '@imhalawa/forge-sdk'
import { basename } from 'node:path'

import { findFolder } from '../adapters/folder-address'
import { readWorkingFolder } from '../adapters/working-folder'
import type { Settings } from '../settings'

export const toNode = async (address: string, folder: string, settings: Settings) => {
  const { branch, staged, unstaged, unpushed } = await readWorkingFolder(folder, settings)
  const counts = [
    { number: staged, word: 'staged' },
    { number: unstaged, word: 'unstaged' },
    { number: unpushed, word: 'unpushed' },
  ]
  const shown = counts.filter(({ number }) => number > 0)

  return {
    label: branch,
    note: basename(folder),
    icon: 'branch',
    tone: shown.length > 0 ? 'attention' : 'neutral',
    counts: shown.map(({ number, word }) => ({ text: `${number} ${word}` })),
    actions: [{ label: 'Open in editor', icon: 'open', contract: 'open-in-editor', address }],
  }
}

export const readTreeNode = async ({ address, settings }: Asked<Settings>) => {
  const folder = await findFolder(address)
  return folder ? toNode(address, folder, settings) : undefined
}
