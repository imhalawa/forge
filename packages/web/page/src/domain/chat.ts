export type ChatStep = { tool: string; about: string; at?: string }

export type Question = { question: string; options: string[] }

export type PlanStep = {
  content: string
  status: string
}

export type ChatItem = {
  plan?: PlanStep[]
  id: string
  kind: 'you' | 'agent' | 'thinking' | 'tool'
  text: string
  at?: string
  tool?: string
  isDone?: boolean
  isError?: boolean
  isCut?: boolean
  output?: string
  patch?: string[]
  questions?: Question[]
}

export type Chat = { items: ChatItem[]; steps: ChatStep[]; partial?: string }

export type WaitingMessage = { id: number; text: string }

const SECONDS_LIMIT = 100_000_000_000

export const millisecondsOf = (at: number): number => at < SECONDS_LIMIT ? at * 1000 : at

const momentOf = (at: string | number): Date => new Date(typeof at === 'number' ? millisecondsOf(at) : at)

export const clock = (at: string | number | undefined): string => {
  if (at === undefined) return ''
  return momentOf(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export const clockOrDay = (at: string | number | undefined, now = new Date()): string => {
  if (at === undefined) return ''
  const moment = momentOf(at)
  if (moment.toDateString() === now.toDateString()) return clock(at)
  return moment.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export const toolName = (tool: string): string => tool.replace(/^mcp__.+__/u, '')

export const doingNow = (steps: ChatStep[], lastSaidAt = ''): string => {
  const step = steps.at(-1)
  if (!step?.at || step.at <= lastSaidAt) return 'Working'
  return [toolName(step.tool), step.about].filter(Boolean).join(': ')
}
