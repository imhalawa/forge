import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { ghOf } from '../adapters/gh-program'
import { checkDescription } from '../domain/description'
import { placeOf } from '../domain/pull-request-address'
import { opened } from '../domain/shapes'
import type { Settings } from '../settings'

export const about = 'Changes the title, description or base branch of a pull request.'
export const input = fields({}, { title: text, text, base: text })
export const output = opened
export const forAgents = true

type Input = ValueOf<typeof input>

export default async ({ address, input, settings }: Asked<Settings, Input>) => {
  const { url } = placeOf(address, settings.host)
  const { title, text, base } = input
  checkDescription(title, text)
  const changes = [
    ...(title === undefined ? [] : ['--title', title]),
    ...(text === undefined ? [] : ['--body', text]),
    ...(base === undefined ? [] : ['--base', base]),
  ]
  if (changes.length > 0) await ghOf(settings)(['pr', 'edit', url, ...changes])
  return { address, url }
}
