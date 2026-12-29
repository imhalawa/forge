import type { Core } from '@imhalawa/forge-sdk'

import { callTool, listTools } from './agent-tools'

type Message = {
  id?: string | number | null
  method?: string
  params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> }
}

const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
const NOT_FOUND = -32601
const PARSE_ERROR = -32700

const textResult = (text: string) => ({ content: [{ type: 'text', text }] })

const failure = (id: Message['id'], code: number, message: string) => ({
  jsonrpc: '2.0',
  id,
  error: { code, message },
})

const calledTool = async (core: Core, params: NonNullable<Message['params']>) => {
  try {
    const value = await callTool(core, params.name ?? '', params.arguments ?? {})
    return textResult(JSON.stringify(value ?? null))
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    return { ...textResult(why), isError: true }
  }
}

const resultOf = async (core: Core, method: string, params: NonNullable<Message['params']>) => {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: params.protocolVersion || DEFAULT_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: 'forge', version: '1' },
      }
    case 'tools/list':
      return { tools: await listTools(core).catch(() => []) }
    case 'tools/call':
      return calledTool(core, params)
    case 'ping':
      return {}
    default:
      return undefined
  }
}

export const replyTo = async (core: Core, line: string) => {
  let message: Message
  try {
    message = JSON.parse(line) as Message
  } catch {
    return failure(null, PARSE_ERROR, 'Parse error: the message is not valid JSON.')
  }

  const { id, method = '', params = {} } = message ?? {}
  if (id === undefined || id === null) return undefined

  const result = await resultOf(core, method, params)
  if (result === undefined) return failure(id, NOT_FOUND, `Method not found: ${method}`)
  return { jsonrpc: '2.0', id, result }
}
