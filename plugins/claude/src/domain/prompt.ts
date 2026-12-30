export type Answer = {
  decision: 'allow' | 'deny'
  message?: string
  answers?: Record<string, string>
}

export type Prompt = {
  id: string
  tool: string
  input: Record<string, unknown>
  isFromSubAgent: boolean
  at: number
  seenAt: number
  answer?: Answer
}

export const QUIET_SECONDS = 15
export const QUESTION_TOOL = 'AskUserQuestion'

const LONGEST_SUMMARY = 120

export const isOpen = (prompt: Prompt, now: number): boolean =>
  !prompt.answer && prompt.seenAt >= now - QUIET_SECONDS

const questionsOf = ({ input }: Prompt): string[] =>
  (Array.isArray(input.questions) ? input.questions : []).map(one => String(one?.question))

export const answersProblem = (prompt: Prompt, { decision, answers }: Answer): string | undefined => {
  const isQuestion = prompt.tool === QUESTION_TOOL && decision === 'allow'
  if (!isQuestion) return answers ? 'Only a question takes answers.' : undefined

  const given = Object.entries(answers ?? {})
  const asked = questionsOf(prompt)
  const isComplete = given.length === asked.length
    && given.every(([question, said]) => asked.includes(question) && said.trim() !== '')
  return isComplete ? undefined : 'Answer every question.'
}

const subjectOf = ({ input }: Prompt): string => {
  const subject = input.command ?? input.file_path ?? input.url ?? ''
  const [line = ''] = String(subject).split('\n')
  return line.length > LONGEST_SUMMARY ? `${line.slice(0, LONGEST_SUMMARY)}…` : line
}

export const summaryOf = (prompt: Prompt, { decision }: Answer): string => {
  const done = decision === 'allow' ? 'Approved' : 'Sent back'
  const subject = subjectOf(prompt)
  return `${done} from the page, ${prompt.tool}${subject ? `: ${subject}` : ''}`
}
