import type { Core, PluginContext } from '../../../packages/sdk/src'
import { placeOf } from './address'
import { ghOf } from './gh'
import { readFacts } from './read'
import type { ChangeFacts, Settings, StoredChange } from './types'

const COLLECTION = 'facts'
const RUNNING_CHECKS_SECONDS = 30
const OPEN_SECONDS = 180

export const freshSeconds = (facts: ChangeFacts): number => {
  if (facts.state === 'closed') return Infinity
  if (facts.state === 'merged') return facts.mergeCommit ? Infinity : RUNNING_CHECKS_SECONDS

  const isRunning = facts.checks.some(check => check.state === 'waiting')
  return isRunning ? RUNNING_CHECKS_SECONDS : OPEN_SECONDS
}

export const isFresh = ({ facts, readAt }: StoredChange, now: number): boolean =>
  now - readAt < freshSeconds(facts) * 1000

export const storedChange = async (core: Core, address: string): Promise<StoredChange | undefined> => {
  const document = await core.get<StoredChange>(COLLECTION, address)
  return document?.value
}

export const refresh = async (
  { core, settings }: PluginContext<Settings>,
  address: string,
): Promise<ChangeFacts> => {
  const place = placeOf(address, settings.host)
  const facts = await readFacts(ghOf(settings), place, settings.states)
  const before = await storedChange(core, address)

  const isDifferent = JSON.stringify(before?.facts) !== JSON.stringify(facts)
  const value: StoredChange = { facts, readAt: Date.now() }
  const event = { name: 'change.changed@1', address, data: { state: facts.state } }
  await core.commit({
    writes: [{ collection: COLLECTION, key: address, value }],
    events: isDifferent ? [event] : [],
  })
  return facts
}

export const currentFacts = async (context: PluginContext<Settings>, address: string): Promise<ChangeFacts> => {
  const stored = await storedChange(context.core, address)
  if (stored && isFresh(stored, Date.now())) return stored.facts
  return refresh(context, address)
}
