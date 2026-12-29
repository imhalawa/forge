import type { AgentState } from './session'

export const countOfWorking = (states: AgentState[]): { amount: number; text: string } => {
  const amount = states.filter(state => state === 'working').length
  const text = amount === 1 ? '1 agent working' : `${amount || 'No'} agents working`
  return { amount, text }
}
