import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

export default async ({ address, input, settings }: Asked<Settings, InputOf<'update-change'>>) => {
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
