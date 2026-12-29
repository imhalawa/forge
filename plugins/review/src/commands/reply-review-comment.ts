import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { newReply, THREAD_CLOSED } from '../domain/thread'
import type { Settings } from '../settings'
import { updateThread } from '../store/threads'

export const about = 'Answers a review comment thread, or says you are working on it.'
export const answersFor = ['git']
export const input = fields(
  {
    id: text,
    state: { ...oneOf('working', 'answered'), description: '"working" when you start on the thread, "answered" '
      + 'when you reply.' },
  },
  { text, to: { ...text, description: 'Id of the reply from the user that you are answering.' } },
)
export const output = anything
export const forAgents = true

type Input = ValueOf<typeof input>

export const reply = async (reviewed: ReviewedFolder, { id, state, text: said, to }: Input) => {
  if (state === 'answered' && !said?.trim()) throw new Problem('invalid-input', 'An answer needs some text.')

  await updateThread(reviewed, id, thread => {
    if (thread.state === 'resolved') throw new Problem('refused', THREAD_CLOSED)
    const newest = thread.replies?.findLast(one => one.from === 'you')
    const isUnread = state === 'answered' && newest !== undefined && newest.id !== to
    const replies = said?.trim() ? [...(thread.replies ?? []), newReply('agent', said)] : thread.replies
    return { ...thread, state: isUnread ? 'waiting' : state, replies }
  })
  return {}
}

export default async (asked: Asked<Settings, Input>) => reply(await reviewedFolder(asked), asked.input)
