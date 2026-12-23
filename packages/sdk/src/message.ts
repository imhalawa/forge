import { fromShape, toProblem, type Problem, type ProblemShape } from './problem'

export type Parameters = Record<string, unknown>

type MessageError = {
  code: number
  message: string
  data?: ProblemShape
}

export type Message = {
  jsonrpc: '2.0'
  id?: number
  method?: string
  params?: Parameters
  result?: unknown
  error?: MessageError
}

const PROBLEM_NUMBER = -32000

export const readMessage = (text: string): Message | undefined => {
  try {
    const message: unknown = JSON.parse(text)
    return typeof message === 'object' && message !== null ? (message as Message) : undefined
  } catch {
    return undefined
  }
}

export const problemIn = (error: NonNullable<Message['error']>): Problem =>
  fromShape(error.data ?? { message: error.message })

export const toReply = async (id: number | undefined, work: () => Promise<unknown>): Promise<Message> => {
  try {
    const result = await work()
    return { jsonrpc: '2.0', id, result: result ?? null }
  } catch (error) {
    const problem = toProblem(error)
    const data = problem.toShape()
    return { jsonrpc: '2.0', id, error: { code: PROBLEM_NUMBER, message: problem.message, data } }
  }
}
