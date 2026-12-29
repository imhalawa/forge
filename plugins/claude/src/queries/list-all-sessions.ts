import type { Asked, Core } from '@imhalawa/forge-sdk'
import { fields, list, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { glimpseOf } from '../adapters/session-glimpses'
import { ATTENTION, attentionOf } from '../domain/attention'
import { type Session, stateOf } from '../domain/session'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { SESSIONS } from '../store/sessions'
import { toNode } from './read-tree-node'

const MOST_STOPPED = 30

const listed = fields({ address: text, title: text }, { doing: text, since: number, folder: text, files: number })

export const about = 'Every agent session, grouped by what it needs from you.'
export const output = fields({ groups: list(fields({ name: oneOf(...ATTENTION), sessions: list(listed) })) })
export const timeoutSeconds = 30

const changedIn = async (core: Core, settings: Settings, folder: string): Promise<number | undefined> => {
  const address = settings.folderAddress.replace('{folder}', folder)
  try {
    const { files } = await core.request<{ files: unknown[] }>('read-diff', { address, input: {} })
    return files.length
  } catch {
    return undefined
  }
}

export default async ({ core, settings }: Asked<Settings>) => {
  const stored = (await core.list<Session>(SESSIONS)).toSorted((one, two) => two.value.since - one.value.since)
  const isGone = ({ value }: (typeof stored)[number]) => stateOf(value) === 'gone'
  const shown = [...stored.filter(one => !isGone(one)), ...stored.filter(isGone).slice(0, MOST_STOPPED)]
  const folders = [...new Set(shown.flatMap(({ value }) => value.folder ?? []))]
  const counted = folders.map(async folder => [folder, await changedIn(core, settings, folder)] as const)
  const changed = new Map(await Promise.all(counted))

  const sessions = await Promise.all(shown.map(async ({ key, value }) => {
    const { label, note } = toNode(key, value, await glimpseOf(key, settings.claudeFolder))
    const { since, folder } = value
    const files = folder ? changed.get(folder) : undefined
    const group = attentionOf(stateOf(value), files)
    return { group, address: addressOf(key), title: label, doing: note, since, folder, files }
  }))
  const groups = ATTENTION.map(name => ({
    name,
    sessions: sessions.filter(one => one.group === name).map(({ group, ...session }) => session),
  }))
  return { groups: groups.filter(group => group.sessions.length > 0) }
}
