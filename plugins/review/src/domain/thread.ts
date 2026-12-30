import type { Comment, KeptComment, Reply } from './comment'

export const THREAD_CLOSED = 'This thread is resolved or no longer exists.'

export const isOpenThread = ({ state }: Comment): boolean => state !== undefined && state !== 'resolved'

export const newReply = (from: Reply['from'], text: string): Reply =>
  ({ id: crypto.randomUUID(), from, text, at: Date.now() })

export const ATTACHED_NOTE = 'A picture or file in a comment is a path on this machine: read it.'

export const hasAttachment = (text: string): boolean => text.includes('/attachments/')

export const threadInstruction = (folder: string, ids: string[]): string =>
  [
    `Reply in each thread with the forge reply-review-comment tool at the address git:${folder}:`,
    `${ids.map(id => `id ${id}`).join(', ')}.`,
    'Before you change code, call the tool with state "working".',
    'Give each comment to a background sub-agent of its own: the haiku model when it is simple,',
    'else the sonnet model, never another one. Answer every thread, also when no code changes.',
    'Sub-agents that change code run one at a time.',
  ].join(' ')

export const shownReply = ({ path, line }: KeptComment, { text }: Reply): string =>
  `Review reply on ${path.split('/').at(-1)}${line === undefined ? '' : `:${line}`}: ${text}`

export const replyPrompt = (folder: string, comment: KeptComment, reply: Reply): string => {
  const place = comment.line === undefined ? comment.path : `${comment.path}, line ${comment.line}`
  return [
    `My reply in the review thread on ${place}, where I wrote: ${comment.text}`,
    reply.text,
    ...(hasAttachment(`${comment.text}\n${reply.text}`) ? [ATTACHED_NOTE] : []),
    threadInstruction(folder, [comment.id]),
    `When you answer, set the "to" parameter to "${reply.id}".`,
  ].join('\n\n')
}
