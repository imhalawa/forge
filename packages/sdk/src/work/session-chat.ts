export type ChatStep = { tool: string; about: string; at?: string }

export type Question = { question: string; options: string[] }

export type PlanStep = {
  content: string
  status: string
}

export type ChatItem = {
  plan?: PlanStep[]
  plannedText?: string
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

export const toolName = (tool: string): string => tool.replace(/^mcp__.+__/u, '')

export const doingNow = (steps: ChatStep[], lastSaidAt = ''): string => {
  const step = steps.at(-1)
  if (!step?.at || step.at <= lastSaidAt) return 'Working'
  return [toolName(step.tool), step.about].filter(Boolean).join(': ')
}
