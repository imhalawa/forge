import { type Answer, QUESTION_TOOL } from './prompt'

export type Hooked = {
  session_id: string
  tool_name: string
  tool_input: Record<string, unknown>
  agent_id?: string
}

export type Decision =
  | { behavior: 'allow'; updatedInput?: Record<string, unknown> }
  | { behavior: 'deny'; message: string }

const PLAN_TOOL = 'ExitPlanMode'
const SENT_BACK = 'The user rejected this from the Forge page.'

export const decisionFor = ({ tool_name, tool_input }: Hooked, { decision, message, answers }: Answer): Decision => {
  if (decision === 'deny') return { behavior: 'deny', message: message || SENT_BACK }
  if (tool_name === QUESTION_TOOL) return { behavior: 'allow', updatedInput: { ...tool_input, answers } }
  if (tool_name === PLAN_TOOL) return { behavior: 'allow', updatedInput: tool_input }
  return { behavior: 'allow' }
}
