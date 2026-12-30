import type { EngineInterface } from 'claude-code'

import { act, addressOf, ask } from '../adapters/core-client'
import { midTurnText } from '../domain/mid-turn'
import { slashCommandIn } from '../domain/slash-command'
import { isInTurn, turnNow } from './report-state'

type Message = {
  id: number
  text: string
  shown?: string
}

type Outcome = {
  problem?: string
}

const STOPPED_BY_USER = 'the session was stopped'
const outcomes = new Map<number, Outcome | 'running' | 'handed'>()

const problemOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function lineFor($: EngineInterface, { text, shown }: Message): Promise<string> {
  if (!shown) return text
  const message = { type: 'user' as const, content: [{ type: 'text' as const, text }] }
  return $.session.append({ message }).then(() => shown, () => text)
}

async function submit($: EngineInterface, message: Message): Promise<Outcome> {
  const { text } = message
  const slash = slashCommandIn(text)
  if (slash && (await $.command.list()).some(({ name }) => name === slash.command)) {
    await $.command.run(slash)
    return {}
  }
  const answer = await $.prompt.submit({ text: await lineFor($, message) })
  return 'drop' in answer && answer.drop ? { problem: `The session rejected the message: ${String(answer.drop)}` } : {}
}

async function carryOut($: EngineInterface, message: Message): Promise<void> {
  outcomes.set(message.id, 'running')
  const outcome = await submit($, message).catch((error: unknown) => ({ problem: problemOf(error) }))
  if (outcome.problem?.includes(STOPPED_BY_USER)) outcomes.delete(message.id)
  else outcomes.set(message.id, outcome)
}

async function waitingFor($: EngineInterface) {
  const session = await $.session.id()
  const address = addressOf(session)
  const waiting = await ask<{ messages: Message[]; interruptAt?: number }>($, 'read-session-messages', { address })
  return { session, address, ...waiting }
}

async function confirm($: EngineInterface, session: string, id: number, outcome: Outcome) {
  await act($, 'confirm-message-handled', addressOf(session), { session, message: id, ...outcome })
  outcomes.delete(id)
}

export async function handOver($: EngineInterface): Promise<string | undefined> {
  const { messages } = await waitingFor($)
  const fresh = messages.filter(message => !outcomes.has(message.id) && !slashCommandIn(message.text))
  for (const message of fresh) outcomes.set(message.id, 'handed')
  return midTurnText(fresh)
}

export const handedOver = (): number[] =>
  [...outcomes].filter(([, outcome]) => outcome === 'handed').map(([id]) => id)

export const wasRead = (ids: number[]): void => {
  for (const id of ids) outcomes.set(id, {})
}

export const giveBack = (): void => {
  for (const id of handedOver()) outcomes.delete(id)
}

export async function deliver($: EngineInterface): Promise<void> {
  const { session, messages, interruptAt = 0 } = await waitingFor($)
  const turn = turnNow()
  if (turn && interruptAt > turn.startedAt) await $.turn.abort({ turnId: turn.turnId })

  for (const message of messages) {
    const outcome = outcomes.get(message.id)
    if (outcome === undefined) {
      if (!isInTurn()) void carryOut($, message)
    } else if (outcome !== 'running' && outcome !== 'handed') {
      await confirm($, session, message.id, outcome)
    }
  }
}
