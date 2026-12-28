import type { Conversation } from './conversation'
import { addressOf, subAgentAddressOf } from './session-address'

export type SubAgentState = 'working' | 'finished' | 'stopped'

export type SubAgentFacts = {
  agentType?: string
  description?: string
  name?: string
  parentAgentId?: string
  finished?: boolean
  stoppedByUser?: boolean
}

export type SubAgentFile = {
  id: string
  facts: SubAgentFacts
  startedAt: number
  changedAt: number
}

export type SubAgent = {
  address: string
  title: string
  partOf: string
  state: SubAgentState
  since: number
  kind?: string
  note?: string
}

export const QUIET_SECONDS = 1_800

export const stateOfSubAgent = ({ facts, changedAt }: SubAgentFile, isSessionGone: boolean, now: number) => {
  if (facts.stoppedByUser) return 'stopped'
  if (facts.finished) return 'finished'
  return isSessionGone || changedAt < now - QUIET_SECONDS ? 'stopped' : 'working'
}

export const latestDoing = ({ messages, steps }: Conversation): string | undefined => {
  const step = steps.at(-1)
  if (step) return step.about ? `${step.tool}: ${step.about}` : step.tool
  return messages.findLast(message => message.from === 'agent')?.text
}

export const toSubAgent = (sessionId: string, file: SubAgentFile, state: SubAgentState, note?: string): SubAgent => {
  const { id, facts, startedAt, changedAt } = file
  const { parentAgentId, agentType: kind } = facts
  return {
    address: subAgentAddressOf(sessionId, id),
    title: facts.description ?? facts.name ?? kind ?? 'Sub-agent',
    partOf: parentAgentId ? subAgentAddressOf(sessionId, parentAgentId) : addressOf(sessionId),
    state,
    since: state === 'working' ? startedAt : changedAt,
    kind,
    note,
  }
}
