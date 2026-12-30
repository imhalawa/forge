import type { EngineInterface } from 'claude-code'

import { addressOf, callCore } from '../adapters/core-client'
import { withReporters } from '../domain/test-reporter'

const LARGEST_INPUT_CHARACTERS = 20_000
const LARGEST_OUTPUT_CHARACTERS = 100_000
const NOT_ARGUMENTS = new Set(['tool', 'tool_use_id', 'agentId', 'consent', 'requestMeta'])

export type ToolUse = {
  call: Record<string, unknown>
  output?: string
  startedAt: number
}

export const argumentsOf = (call: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(call).filter(([name]) => !NOT_ARGUMENTS.has(name)))

export async function reporterFor($: EngineInterface, call: Record<string, unknown>): Promise<string | undefined> {
  if (call.tool !== 'Bash' || typeof call.command !== 'string') return undefined

  const temporary = (await $.env.get('TMPDIR')) || '/tmp'
  const folder = `${temporary.replace(/\/$/u, '')}/forge-tests/${String(call.tool_use_id ?? Date.now())}`
  const command = withReporters(call.command, folder)
  if (command) await $.process.run(['mkdir', '-p', folder])
  return command
}

export async function publishToolUsed($: EngineInterface, { call, output, startedAt }: ToolUse): Promise<void> {
  const input = argumentsOf(call)
  const isSmall = JSON.stringify(input).length <= LARGEST_INPUT_CHARACTERS

  const session = await $.session.id()
  const folder = await $.session.cwd()
  const data = {
    tool: String(call.tool),
    folder,
    startedAt,
    ...(isSmall ? { input } : {}),
    ...(output ? { output: output.slice(-LARGEST_OUTPUT_CHARACTERS) } : {}),
  }

  await callCore($, 'publish', { name: 'agent-tool-used', address: addressOf(session), data })
}
