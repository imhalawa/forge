import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { runningServer } from '../adapters/open-server'
import type { Settings } from '../settings'

export const about = 'The page of forge in the browser, for one address.'
export const input = fields({}, { about: text })
export const output = fields({ url: text })

type Input = ValueOf<typeof input>

export default ({ input }: Asked<Settings, Input>) => {
  const server = runningServer()
  if (!server) throw new Problem('unavailable', 'The web page is not ready yet.')
  return { url: server.link(input.about) }
}
