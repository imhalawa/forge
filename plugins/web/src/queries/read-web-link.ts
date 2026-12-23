import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { runningServer } from '../adapters/open-server'
import type { Settings } from '../settings'

export default ({ input }: Asked<Settings, InputOf<'read-web-link'>>) => {
  const server = runningServer()
  if (!server) throw new Problem('unavailable', 'The web page is not ready yet.')
  return { url: server.link(input.about) }
}
