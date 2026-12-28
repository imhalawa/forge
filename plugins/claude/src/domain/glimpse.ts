import type { Conversation } from './conversation'

export type Glimpse = {
  title?: string
  doing?: string
  said?: string
}

type Named = { type?: string; agentName?: string; aiTitle?: string }

const NAMED = /"type":"(?:agent-name|ai-title)"/u
const LONGEST_SAID = 200

export const latestDoing = ({ messages, steps }: Conversation): string | undefined => {
  const step = steps.at(-1)
  if (step) return step.about ? `${step.tool}: ${step.about}` : step.tool
  return latestSaid(messages)
}

export const latestSaid = (messages: Conversation['messages']): string | undefined =>
  messages.findLast(({ from }) => from === 'agent')?.text.split('\n')[0]?.slice(0, LONGEST_SAID)

const namedIn = (line: string): Named => {
  try {
    return JSON.parse(line) as Named
  } catch {
    return {}
  }
}

export const titleIn = (lines: string[]): string | undefined => {
  const named = lines.filter(line => NAMED.test(line)).map(namedIn)
  const given = named.findLast(({ agentName }) => agentName)?.agentName
  return given ?? named.findLast(({ aiTitle }) => aiTitle)?.aiTitle
}
