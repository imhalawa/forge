import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { type Program, terminalUrl } from '../adapters/terminal-server'

export const about = 'Lets the page open one agent session in a terminal, once.'
export const output = fields({ url: text })
export const pageOnly = true
export const answersFor = ['all']

export default async ({ address, core }: Asked<Record<string, unknown>>) => {
  const wanted = await core.request<Program>('read-session-terminal', { address })
  return { url: terminalUrl(wanted) }
}
