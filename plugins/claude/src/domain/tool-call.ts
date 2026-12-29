export type Question = { question: string; options: string[] }

export type PlanStep = {
  content: string
  status: string
}

export type ToolCall = {
  plan?: PlanStep[]
  plannedText?: string
  tool: string
  about: string
  isDone?: boolean
  isError?: boolean
  output?: string
  isCut?: boolean
  patch?: string[]
  questions?: Question[]
}

type TextBlock = {
  type?: string
  text?: string
}

export type ResultBlock = {
  content?: string | TextBlock[]
  is_error?: boolean
}

type Hunk = {
  oldStart: number
  oldLines: number
  newStart: number
  newLines: number
  lines: string[]
}

export type Outcome = { structuredPatch?: Hunk[]; type?: string; content?: unknown; plan?: unknown }

type Input = Record<string, unknown>

const LONGEST_ABOUT = 200
const LONGEST_OUTPUT = 4000
const MOST_PATCH_LINES = 200
const LONGEST_PLAN = 20_000
const TELLING_INPUTS = ['file_path', 'notebook_path', 'description', 'command', 'pattern', 'query', 'url', 'skill']
const COMMAND_INPUT = 'command'

const aboutOf = (input: Input): string => {
  const name = TELLING_INPUTS.find(candidate => typeof input[candidate] === 'string')
  return name ? String(input[name]).slice(0, LONGEST_ABOUT) : ''
}

type Option = {
  label?: string
}

type Asked = {
  question?: string
  options?: Option[]
}

const PLAN_TOOLS = ['mcp__ccd_turn__update_plan', 'TodoWrite']
const PLANNING_TOOL = 'ExitPlanMode'

const planIn = (tool: string, input: Input): PlanStep[] | undefined => {
  if (!PLAN_TOOLS.includes(tool)) return undefined
  const listed = (input.items ?? input.todos) as Partial<PlanStep>[] | undefined
  return listed?.map(({ content = '', status = '' }) => ({ content, status }))
}

const questionsIn = (input: Input): Question[] | undefined => {
  const asked = input.questions as Asked[] | undefined
  return asked?.map(({ question = '', options = [] }) => ({
    question,
    options: options.map(option => option.label ?? ''),
  }))
}

export const callOf = (tool: string, input: Input = {}): ToolCall => {
  const command = input[COMMAND_INPUT]
  const call: ToolCall = { tool, about: aboutOf(input) }
  const questions = questionsIn(input)
  const plan = planIn(tool, input)
  if (plan) call.plan = plan
  if (tool === PLANNING_TOOL && typeof input.plan === 'string') call.plannedText = input.plan.slice(0, LONGEST_PLAN)
  if (typeof command === 'string') call.output = `$ ${command}`.slice(0, LONGEST_OUTPUT)
  if (questions) call.questions = questions
  return call
}

const wordsOf = ({ content = '' }: ResultBlock): string =>
  typeof content === 'string' ? content : content.map(block => block.text ?? '').join('\n')

const headerOf = ({ oldStart, oldLines, newStart, newLines }: Hunk): string =>
  `@@ -${oldStart},${oldLines} +${newStart},${newLines} @@`

const patchOf = ({ structuredPatch = [], type, content }: Outcome): string[] => {
  const written = type === 'create' && typeof content === 'string' ? content.split('\n') : []
  const changed = structuredPatch.flatMap(hunk => [headerOf(hunk), ...hunk.lines])
  return changed.length > 0 ? changed : written.map(line => `+${line}`)
}

export const finished = (call: ToolCall, result: ResultBlock, outcome: Outcome = {}): ToolCall => {
  const patch = result.is_error ? [] : patchOf(outcome)
  const written = [call.output, patch.length > 0 ? '' : wordsOf(result).trim()].filter(Boolean).join('\n')
  const { plan } = outcome
  const planned = call.tool === PLANNING_TOOL && typeof plan === 'string' ? plan.slice(0, LONGEST_PLAN) : undefined
  return {
    ...call,
    ...(planned && { plannedText: planned }),
    isDone: true,
    isError: result.is_error === true,
    output: written.slice(0, LONGEST_OUTPUT) || undefined,
    patch: patch.length > 0 ? patch.slice(0, MOST_PATCH_LINES) : undefined,
    isCut: written.length > LONGEST_OUTPUT || patch.length > MOST_PATCH_LINES,
  }
}
