import type { EngineInterface } from 'claude-code'

import { act, addressOf, ask } from '../adapters/core-client'

type Message = {
  id: number
  kind: string
  text: string
  input?: unknown
}

type Outcome = {
  result?: unknown
  problem?: string
}

const MCP_TOOL = /^mcp__(.+?)__(.+)$/u

const outcomes = new Map<number, Outcome | 'running'>()

const problemOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function submit($: EngineInterface, text: string): Promise<Outcome> {
  const answer = await $.prompt.submit({ text })
  return 'drop' in answer && answer.drop ? { problem: `The session refused it: ${String(answer.drop)}` } : {}
}

async function runTool($: EngineInterface, name: string, input: unknown): Promise<Outcome> {
  const [, server, tool] = name.match(MCP_TOOL) ?? []
  if (!server || !tool) return { problem: `${name} is not the name of an MCP tool.` }

  const result = await $.mcp.call(server, tool, (input ?? {}) as Record<string, unknown>)
  return result.isError ? { problem: JSON.stringify(result.content) } : { result }
}

async function carryOut($: EngineInterface, message: Message): Promise<void> {
  outcomes.set(message.id, 'running')
  const work = message.kind === 'tool' ? runTool($, message.text, message.input) : submit($, message.text)
  const outcome = await work.catch((error: unknown) => ({ problem: problemOf(error) }))
  outcomes.set(message.id, outcome)
}

export async function deliver($: EngineInterface): Promise<void> {
  const session = await $.session.id()
  const address = addressOf(session)
  const { messages } = await ask<{ messages: Message[] }>($, 'read-session-messages', { address })

  for (const message of messages) {
    const outcome = outcomes.get(message.id)
    if (outcome === undefined) {
      void carryOut($, message)
    } else if (outcome !== 'running') {
      await act($, 'confirm-message-handled', address, { session, message: message.id, ...outcome })
      outcomes.delete(message.id)
    }
  }
}
