import type { ReviewComment, ThreadState } from './review'

const STATE_WORDS = {
  waiting: 'Waiting for the agent',
  working: 'The agent is working',
  answered: 'Answered',
  resolved: 'Resolved',
} as const satisfies Record<ThreadState, string>

export const threadWords = ({ state, isSuggested, isSent, isOutdated }: ReviewComment) => {
  if (isSuggested) return 'Suggested by an agent'
  if (state) return STATE_WORDS[state]
  if (isSent) return 'Sent'
  return isOutdated ? 'The code changed since' : 'Not sent yet'
}

export const isOpenThread = ({ state }: ReviewComment): boolean => state !== undefined && state !== 'resolved'
