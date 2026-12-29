import { homedir } from 'node:os'
import { join } from 'node:path'

import { coreCalls } from './core-calls'
import type { CoreEvent } from './core-types'
import { problemIn, readMessage, type Message } from './message'
import { Problem } from './problem'
import { readLines } from './read-lines'

const NOT_RUNNING = 'Forge is not running. Run: bun run start'
const DATA = 'data: '

export const forgeFolder = (): string => process.env.FORGE_HOME || join(homedir(), '.forge')

export const socketPath = (folder = forgeFolder()): string => join(folder, 'core.sock')

const send = async (socket: string, message: Message): Promise<Message> => {
  const options = { unix: socket, method: 'POST', body: JSON.stringify(message) }
  try {
    const response = await fetch('http://forge/rpc', options)
    const text = await response.text()
    return readMessage(text) ?? { jsonrpc: '2.0' }
  } catch {
    throw new Problem('unavailable', NOT_RUNNING)
  }
}

const ownSocket = (): string => process.env.FORGE_SOCKET || socketPath()

export const connectClient = (client: string, socket = ownSocket()) =>
  coreCalls(async (method, parameters) => {
    const params = { ...parameters, client }
    const reply = await send(socket, { jsonrpc: '2.0', id: 1, method, params })
    if (reply.error) throw problemIn(reply.error)
    return reply.result
  })

export const followEvents = (
  client: string,
  names: string[],
  listener: (event: CoreEvent) => void,
  socket = ownSocket(),
  onEnd?: (problem: Problem) => void,
  onOpen?: () => void,
): (() => void) => {
  const stopper = new AbortController()
  const query = new URLSearchParams({ client, names: names.join(',') })
  const options = { unix: socket, signal: stopper.signal, timeout: false }

  const follow = async (): Promise<void> => {
    const response = await fetch(`http://forge/events?${query}`, options)
    if (!response.ok || !response.body) return
    let isOpen = false
    for await (const line of readLines(response.body)) {
      if (!isOpen) onOpen?.()
      isOpen = true
      if (line.startsWith(DATA)) listener(JSON.parse(line.slice(DATA.length)) as CoreEvent)
    }
  }
  const ended = (): void => {
    if (!stopper.signal.aborted) onEnd?.(new Problem('unavailable', NOT_RUNNING))
  }
  void follow().then(ended, ended)
  return () => stopper.abort()
}
