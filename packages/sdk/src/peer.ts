import { problemIn, readMessage, toReply, type Message, type Parameters } from './message'
import { Problem } from './problem'

type Waiting = {
  resolve: (result: unknown) => void
  reject: (problem: Problem) => void
}

export type Handle = (method: string, parameters: Parameters) => Promise<unknown>
export type Peer = ReturnType<typeof createPeer>

export const createPeer = (writeLine: (line: string) => void, handle: Handle) => {
  const waitingCalls = new Map<number, Waiting>()
  let lastId = 0
  let closedBecause: Problem | undefined

  const send = (message: Message): void => writeLine(JSON.stringify(message))

  const settle = (message: Message): void => {
    const id = message.id ?? 0
    const waiting = waitingCalls.get(id)
    if (!waiting) return

    waitingCalls.delete(id)
    if (message.error) waiting.reject(problemIn(message.error))
    else waiting.resolve(message.result)
  }

  const answer = async (message: Message, method: string): Promise<void> => {
    const work = () => handle(method, message.params ?? {})
    const reply = await toReply(message.id, work)
    if (message.id !== undefined) send(reply)
  }

  const giveUpAfter = (id: number, seconds: number): Timer =>
    setTimeout(() => {
      const waiting = waitingCalls.get(id)
      waitingCalls.delete(id)
      send({ jsonrpc: '2.0', method: 'cancel', params: { id } })
      waiting?.reject(new Problem('timeout', `No response within ${seconds} seconds.`))
    }, seconds * 1000)

  const call = async (method: string, params: Parameters, timeoutSeconds?: number): Promise<unknown> => {
    if (closedBecause) throw closedBecause

    lastId += 1
    const id = lastId
    const result = new Promise<unknown>((resolve, reject) => waitingCalls.set(id, { resolve, reject }))
    const timer = timeoutSeconds === undefined ? undefined : giveUpAfter(id, timeoutSeconds)

    send({ jsonrpc: '2.0', id, method, params })
    return result.finally(() => clearTimeout(timer))
  }

  const tell = (method: string, params: Parameters): void => {
    if (!closedBecause) send({ jsonrpc: '2.0', method, params })
  }

  const receive = (line: string): void => {
    const message = readMessage(line)
    if (!message) return
    if (message.method) void answer(message, message.method)
    else settle(message)
  }

  const close = (problem: Problem): void => {
    closedBecause = problem
    for (const waiting of waitingCalls.values()) waiting.reject(problem)
    waitingCalls.clear()
  }

  return { call, tell, receive, close }
}
