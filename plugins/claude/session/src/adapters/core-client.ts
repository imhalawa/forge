import type { EngineInterface } from 'claude-code'

const CLIENT = 'claude-session'

type Asked = {
  address?: string
  input?: unknown
  actionId?: string
  everyone?: boolean
}

type Reply = {
  result?: unknown
  error?: { message: string }
}

async function socketPath($: EngineInterface): Promise<string> {
  const socket = await $.env.get('FORGE_SOCKET')
  if (socket) return socket

  const folder = (await $.env.get('FORGE_HOME')) || `${await $.env.get('HOME')}/.forge`
  return `${folder}/core.sock`
}

export async function callCore<Value>(
  $: EngineInterface,
  method: string,
  parameters: Record<string, unknown>,
): Promise<Value> {
  const params = { ...parameters, client: CLIENT }
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  const init = { method: 'POST', body, socketPath: await socketPath($) }

  const response = await $.http.fetch('http://forge/rpc', init)
  const reply = JSON.parse(response.text) as Reply
  if (reply.error) throw new Error(reply.error.message)
  return reply.result as Value
}

export function ask<Value>($: EngineInterface, contract: string, asked: Asked): Promise<Value> {
  return callCore<Value>($, 'request', { contract, ...asked })
}

export function act<Value>($: EngineInterface, contract: string, address: string, input: unknown): Promise<Value> {
  return ask<Value>($, contract, { address, input, actionId: crypto.randomUUID() })
}

export const addressOf = (sessionId: string): string => `claude:${sessionId}`
