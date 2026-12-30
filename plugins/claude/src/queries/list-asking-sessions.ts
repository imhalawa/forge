import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { glimpseOf } from '../adapters/session-glimpses'
import { wantOf } from '../domain/prompt'
import { type Session, stateOf } from '../domain/session'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { openPromptsBySession } from '../store/prompts'
import { SESSIONS } from '../store/sessions'
import { toNode } from './read-tree-node'

export const about = 'The agent sessions that wait for you.'
export const output = fields({
  needs: list(fields({ address: text, title: text, why: text, actions: list(fields({ label: text, open: text })) })),
})

export default async ({ core, settings }: Asked<Settings>) => {
  const stored = await core.list<Session>(SESSIONS)
  const prompted = await openPromptsBySession(core)
  const waiting = stored.filter(({ key, value }) => stateOf(value) === 'waiting' || prompted.has(key))
    .toSorted((one, two) => two.value.since - one.value.since)
  const needs = await Promise.all(waiting.map(async ({ key, value }) => {
    const node = toNode(key, value, await glimpseOf(key, settings.claudeFolder))
    const address = addressOf(key)
    const prompt = prompted.get(key)
    const why = prompt ? wantOf(prompt) : node.note ?? 'The agent waits for you'
    return { address, title: `Answer “${node.label}”`, why, actions: [{ label: 'Answer', open: address }] }
  }))
  return { needs }
}
