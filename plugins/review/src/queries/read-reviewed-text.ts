import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { reviewedFolder } from '../adapters/reviewed-folder'
import type { Settings } from '../settings'
import { readMarkedText } from '../store/reviewed-marks'

export const about = 'The text one file had when you last marked it as reviewed.'
export const answersFor = ['git']
export const input = fields({ path: text }, { version: text })
export const output = fields({}, { text })

type Input = ValueOf<typeof input>

export default async (asked: Asked<Settings, Input>) => {
  const { core, folder } = await reviewedFolder(asked)
  const marked = await readMarkedText(core, folder, asked.input.path)
  return marked === undefined ? {} : { text: marked }
}
