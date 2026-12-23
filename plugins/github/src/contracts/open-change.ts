import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { addressOfUrl, repositoryName } from '../domain/pull-request-address'
import type { Settings } from '../settings'

type OpenInput = {
  repository: string
  title: string
  text: string
  head: string
  base: string
  draft?: boolean
}

export const openChange = async ({ input, settings }: Asked<Settings, OpenInput>) => {
  const { repository, title, text, head, base, draft } = input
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
