import type { ReviewComment } from './review'

const wordsOf = ({ path, line, state, isSuggested, replies = [], text }: ReviewComment): string => {
  const place = line === undefined ? path : `${path}, line ${line}`
  if (isSuggested) return `Suggested comment on ${place}: ${text}`
  const last = replies.findLast(reply => reply.from === 'agent')?.text
  return [`Thread on ${place} is ${state}`, ...(last ? [last] : [])].join('. ')
}

export const threadNews = (comments: ReviewComment[]) => comments
  .filter(({ state, isSuggested }) => state || isSuggested)
  .map(comment => {
    const { id, state, replies = [] } = comment
    const answers = replies.filter(reply => reply.from === 'agent').length
    return { id: `${id} ${state} ${answers}`, words: wordsOf(comment) }
  })
