import type { Core, PluginContext } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { readPullRequest } from '../adapters/pull-request-reader'
import type { PullRequest } from '../domain/pull-request'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

type StoredPullRequest = {
  facts: PullRequest
  readAt: number
}

const COLLECTION = 'facts'
const RUNNING_CHECKS_SECONDS = 30
const OPEN_SECONDS = 180

export const freshSeconds = (facts: PullRequest): number => {
  if (facts.state === 'closed') return Infinity
  if (facts.state === 'merged') return facts.mergeCommit ? Infinity : RUNNING_CHECKS_SECONDS

  const isRunning = facts.checks.some(check => check.state === 'waiting')
  return isRunning ? RUNNING_CHECKS_SECONDS : OPEN_SECONDS
}

const isFresh = ({ facts, readAt }: StoredPullRequest, now: number): boolean =>
  now - readAt < freshSeconds(facts) * 1000

export const storedPullRequest = async (core: Core, address: string): Promise<StoredPullRequest | undefined> => {
  const document = await core.get<StoredPullRequest>(COLLECTION, address)
  return document?.value
}

export const refreshPullRequest = async (
  { core, settings }: PluginContext<Settings>,
  address: string,
): Promise<PullRequest> => {
  const place = placeOf(address, settings.host)
  const facts = await readPullRequest(ghOf(settings), place, settings.states)
  const before = await storedPullRequest(core, address)

  const isDifferent = JSON.stringify(before?.facts) !== JSON.stringify(facts)
  const value: StoredPullRequest = { facts, readAt: Date.now() }
  const text = `#${facts.number} ${facts.title} is ${facts.state}`
  const event = { name: 'change-updated', address, data: { state: facts.state, text } }
  await core.commit({
    writes: [{ collection: COLLECTION, key: address, value }],
    events: isDifferent ? [event] : [],
  })
  return facts
}

export const currentPullRequest = async (context: PluginContext<Settings>, address: string): Promise<PullRequest> => {
  const stored = await storedPullRequest(context.core, address)
  if (stored && isFresh(stored, Date.now())) return stored.facts
  return refreshPullRequest(context, address)
}
