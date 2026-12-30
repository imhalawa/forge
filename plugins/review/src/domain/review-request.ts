import type { Comment } from './comment'

export const reviewRequest = (address: string, branch: string, base?: string, skill?: string): string =>
  [
    `Review the change on "${branch}"${base ? `, compared with ${base}` : ''}.`,
    `Its address is ${address}`,
    '',
    ...(skill ? [`Use the "${skill}" skill for the review.`] : []),
    '1. Read the change with the forge read-diff tool at that address.',
    '2. Look for bugs, unhandled cases, missing tests and unnecessary code.',
    '3. For each finding, call the forge suggest-review-comment tool at that address,',
    '   with the path, the line and one short, plain comment.',
    '4. Call the forge summarize-review tool at that address:',
    '   flow: a top-down Mermaid flowchart of how the changed flow works now, a few words per shape,',
    '   databases, queues and services each in their own shape;',
    '   what: the same flow in words; why; and the files in named groups in reading order.',
    '',
    'Do not change any files or send any messages.',
  ].join('\n')

const statusOf = ({ isSuggested, isSent, state }: Comment): string => {
  if (isSuggested) return 'suggested, not decided yet'
  if (state) return state
  return isSent ? 'sent' : 'kept, not sent yet'
}

const lineOf = (comment: Comment): string => {
  const place = comment.line === undefined ? comment.path : `${comment.path}:${comment.line}`
  return `- ${place} (${statusOf(comment)}): ${comment.text.replaceAll('\n', ' ')}`
}

export const followUpRequest = (address: string, comments: Comment[], skill?: string): string =>
  [
    `Review the change at ${address} again, with the forge read-diff tool.`,
    ...(skill ? [`Use the "${skill}" skill for the review.`] : []),
    ...(comments.length > 0 ? ['', 'The comments on it now:', ...comments.map(lineOf), ''] : []),
    'Say what is now fixed, what is still open and what got worse since your last review.',
    'Suggest comments for new findings only, never one that you already made.',
    'Write the overview again with the forge summarize-review tool: flow, a top-down Mermaid flowchart of how',
    'the changed flow works now, a few words per shape, databases, queues and services each in their own shape.',
    '',
    'Do not change any files or send any messages.',
  ].join('\n')
