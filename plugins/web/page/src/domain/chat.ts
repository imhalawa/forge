export type ChatMessage = { from: 'you' | 'agent'; text: string; at?: string }

export type ChatStep = { tool: string; about: string; at?: string }

export type Chat = { messages: ChatMessage[]; steps: ChatStep[] }

export type WaitingMessage = { id: number; text: string }

export const clock = (at: string | number | undefined): string => {
  if (at === undefined) return ''
  return new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export const clockOrDay = (at: string | number | undefined, now = new Date()): string => {
  if (at === undefined) return ''
  const moment = new Date(at)
  if (moment.toDateString() === now.toDateString()) return clock(at)
  return moment.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export const doingNow = (steps: ChatStep[], lastSaidAt = ''): string => {
  const step = steps.at(-1)
  if (!step?.at || step.at <= lastSaidAt) return 'Working'
  return [step.tool, step.about].filter(Boolean).join(': ')
}
