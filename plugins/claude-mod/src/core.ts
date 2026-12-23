import type { EngineInterface } from 'claude-code'

const CLIENT = 'claude-mod'
const NOT_RUNNING = 'The Forge core is not running.'

type Reply = {
  result?: unknown
  error?: { message: string }
}

export class CoreIsDown extends Error {}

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

  const response = await $.http.fetch('http://forge/rpc', init).catch(() => {
    throw new CoreIsDown(NOT_RUNNING)
  })
  const reply = JSON.parse(response.text) as Reply
  if (reply.error) throw new Error(reply.error.message)
  return reply.result as Value
}
