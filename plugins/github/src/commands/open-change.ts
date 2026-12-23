import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { addressOfUrl, repositoryName } from '../domain/pull-request-address'
import type { Settings } from '../settings'

export default async ({ input, settings }: Asked<Settings, InputOf<'open-change'>>) => {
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
