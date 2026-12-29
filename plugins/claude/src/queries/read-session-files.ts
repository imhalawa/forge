import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { filesIn } from '../adapters/folder-files'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

export const about = 'The files in the folder one agent session works in.'
export const output = fields({ files: list(text) })

export default async ({ address, core }: Asked<Settings>) => {
  const folder = (await readSession(core, sessionIdOf(address)))?.value.folder
  return { files: folder ? await filesIn(folder) : [] }
}
