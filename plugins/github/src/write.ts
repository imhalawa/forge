import type { Asked } from '../../../packages/sdk/src'
import { addressOfUrl, placeOf, repositoryName } from './address'
import { ghOf } from './gh'
import type { Settings } from './types'

type OpenInput = {
  repository: string
  title: string
  text: string
  head: string
  base: string
  draft?: boolean
}

type UpdateInput = {
  title?: string
  text?: string
  base?: string
}

export const open = async ({ input, settings }: Asked<Settings, OpenInput>) => {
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

export const update = async ({ address, input, settings }: Asked<Settings, UpdateInput>) => {
  const { url } = placeOf(address, settings.host)
  const { title, text, base } = input
  const changes = [
    ...(title === undefined ? [] : ['--title', title]),
    ...(text === undefined ? [] : ['--body', text]),
    ...(base === undefined ? [] : ['--base', base]),
  ]
  if (changes.length > 0) await ghOf(settings)(['pr', 'edit', url, ...changes])
  return { address, url }
}
