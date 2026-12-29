import type { AgentState } from './session'

export const ATTENTION = ['Needs input', 'Ready for review', 'Working', 'Done'] as const

export type Attention = (typeof ATTENTION)[number]

export const attentionOf = (state: AgentState, files = 0): Attention => {
  if (state === 'waiting') return 'Needs input'
  if (state === 'working') return 'Working'
  return state === 'idle' && files > 0 ? 'Ready for review' : 'Done'
}
