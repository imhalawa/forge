import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { newReply, THREAD_CLOSED } from '../domain/thread'
import type { Settings } from '../settings'
import { saveThread, threadOf } from '../store/threads'

export const about = 'Answers a review comment thread, or says you are working on it.'
export const input = fields({ id: text, state: oneOf('working', 'answered') }, { text })
export const output = anything
export const forAgents = true

type Input = ValueOf<typeof input>

export const reply = async (reviewed: ReviewedFolder, { id, state, text: said }: Input) => {
  if (state === 'answered' && !said?.trim()) throw new Problem('invalid-input', 'An answer needs a text.')
  const thread = await threadOf(reviewed, id)
  if (thread.state === 'resolved') throw new Problem('refused', THREAD_CLOSED)

  const replies = said?.trim() ? [...(thread.replies ?? []), newReply('agent', said)] : thread.replies
  await saveThread(reviewed, { ...thread, state, replies })
  return {}
}

export default async (asked: Asked<Settings, Input>) => reply(await reviewedFolder(asked), asked.input)
