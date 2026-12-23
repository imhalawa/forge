import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

type UpdateInput = {
  title?: string
  text?: string
  base?: string
}

export const updateChange = async ({ address, input, settings }: Asked<Settings, UpdateInput>) => {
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
