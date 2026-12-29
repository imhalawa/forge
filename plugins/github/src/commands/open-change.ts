import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { ghOf } from '../adapters/gh-program'
import { checkDescription } from '../domain/description'
import { addressOfUrl, repositoryName } from '../domain/pull-request-address'
import { opened } from '../domain/shapes'
import type { Settings } from '../settings'

export const about = 'Opens a pull request for a pushed branch.'
export const input = fields({
  repository: text,
  title: text,
  text: { ...text, description: 'Pull request description.' },
  head: { ...text, description: 'Branch with the changes.' },
  base: { ...text, description: 'Branch to merge into.' },
}, { draft: flag })
export const output = opened
export const forAgents = true

type Input = ValueOf<typeof input>

export default async ({ input, settings }: Asked<Settings, Input>) => {
  const { repository, title, text, head, base, draft } = input
  checkDescription(title, text)
  const output = await ghOf(settings)([
    'pr', 'create',
    '--repo', repositoryName(repository),
    '--head', head,
    '--base', base,
    '--title', title,
    '--body', text,
    ...(draft ? ['--draft'] : []),
  ])
  const url = output.trim().split('\n').at(-1)!
  return { address: addressOfUrl(url), url }
}
