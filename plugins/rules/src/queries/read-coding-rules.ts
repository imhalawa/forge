import { join } from 'node:path'

import { type Asked, forgeFolder } from '@imhalawa/forge-sdk'
import { fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { rulesFor } from '../adapters/rule-files'

export const about = 'Returns your coding rules for a file. Call it before you edit the file.'
export const input = fields({ path: text }, { content: { ...text, description: 'New content of the file. Not used '
  + 'yet.' } })
export const output = fields({ rules: list(fields({ title: text, text })) })
export const forAgents = true

type Input = ValueOf<typeof input>

export default ({ input }: Asked<object, Input>) => {
  const rules = rulesFor(input.path, join(forgeFolder(), 'rules'))
  return { rules: rules.map(({ title, text }) => ({ title, text })) }
}
