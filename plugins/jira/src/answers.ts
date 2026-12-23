import { Problem } from '../../../packages/sdk/src'

const SHOWN_LENGTH = 200

type Block = { text?: string }

const textOf = (result: unknown): string => {
  if (typeof result === 'string') return result
  const content = (result as { content?: Block[] } | null)?.content
  if (Array.isArray(content)) return content.map(block => block.text ?? '').join('\n')
  return JSON.stringify(result ?? '')
}

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export const answerOf = (result: unknown, code = 'invalid-input'): unknown => {
  const text = textOf(result)
  const answer = parsed(text)
  const failure = answer as { error?: unknown; errorMessages?: unknown[]; isError?: boolean } | undefined
  const hasFailed = !!failure?.error || !!failure?.isError || !!failure?.errorMessages?.length
  if (answer && typeof answer === 'object' && !hasFailed) return answer

  const shown = text.slice(0, SHOWN_LENGTH)
  throw new Problem(code, `Jira did not answer as expected: ${shown}`)
}
