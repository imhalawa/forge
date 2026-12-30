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

const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/gu

const spelled = (character: string): string => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`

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

export const answersFrom = (
  questions: Question[],
  picked: Record<string, string[]>,
): Record<string, string> | undefined => {
  const said = questions.map(({ question }) => {
    const words = (picked[question] ?? []).filter(word => word.trim() !== '')
    return [question, words.join(', ')] as const
  })
  return said.every(([, words]) => words !== '') ? Object.fromEntries(said) : undefined
}
