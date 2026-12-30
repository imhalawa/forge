export type Prompt = {
  id: string
  tool: string
  input: Record<string, unknown>
  isFromSubAgent: boolean
  isOpen: boolean
}

export type Question = {
  question: string
  multiSelect?: boolean
  options: { label: string; description?: string; preview?: string }[]
}

export type Answer = {
  decision: 'allow' | 'deny'
  message?: string
  answers?: Record<string, string>
}

export const QUESTION_TOOL = 'AskUserQuestion'
export const PLAN_TOOL = 'ExitPlanMode'

const HIDDEN = /(?![\t\n ])[\p{C}\p{Zl}\p{Zp}\p{Zs}]/gu

const spelled = (character: string): string => `\\u{${character.codePointAt(0)?.toString(16)}}`

export const visible = (text: string): string => text.replaceAll(HIDDEN, spelled)

export const shownValue = (value: unknown): string =>
  visible(typeof value === 'string' ? value : JSON.stringify(value, null, 2))

export const questionsOf = ({ tool, input }: Prompt): Question[] =>
  tool === QUESTION_TOOL && Array.isArray(input.questions) ? input.questions as Question[] : []

export const headingOf = ({ tool, isFromSubAgent }: Prompt): string => {
  const who = isFromSubAgent ? 'A sub-agent' : 'The agent'
  if (tool === QUESTION_TOOL) return `${who} asks you`
  if (tool === PLAN_TOOL) return `${who} wants to start on this plan`
  return `${who} wants to use ${visible(tool)}`
}

export const waitingOf = (prompts: Prompt[]): { prompt?: Prompt; waiting: number } => {
  const open = prompts.filter(one => one.isOpen)
  return { prompt: open[0], waiting: open.length }
}

export type Picked = {
  marked: string[]
  typed: string
}

export const answersFrom = (
  questions: Question[],
  picked: Record<string, Picked>,
): Record<string, string> | undefined => {
  const said = questions.map(({ question }) => {
    const { marked = [], typed = '' } = picked[question] ?? {}
    return [question, [...marked, typed.trim()].filter(word => word !== '').join(', ')] as const
  })
  return said.every(([, words]) => words !== '') ? Object.fromEntries(said) : undefined
}
