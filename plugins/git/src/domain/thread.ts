import type { Comment, KeptComment, Reply } from './comment'

export const THREAD_CLOSED = 'That thread is closed.'

export const isOpenThread = ({ state }: Comment): boolean => state !== undefined && state !== 'resolved'

export const newReply = (from: Reply['from'], text: string): Reply =>
  ({ id: crypto.randomUUID(), from, text, at: Date.now() })

export const threadInstruction = (folder: string, ids: string[]): string =>
  [
    `Reply in each thread with the forge reply-review-comment tool at the address git:${folder}:`,
    `${ids.map(id => `id ${id}`).join(', ')}.`,
    'Say "working" before you change code.',
    'Hand code changes to a background sub-agent, one at a time.',
  ].join(' ')

export const replyPrompt = (folder: string, comment: KeptComment, reply: Reply): string => {
  const place = comment.line === undefined ? comment.path : `${comment.path}, line ${comment.line}`
  return [
    `My reply in the review thread on ${place}, where I wrote: ${comment.text}`,
    reply.text,
    threadInstruction(folder, [comment.id]),
    `Pass to "${reply.id}" with your answer.`,
  ].join('\n\n')
}
