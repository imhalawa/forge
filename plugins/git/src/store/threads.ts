import { Problem } from '@imhalawa/forge-sdk'

import type { KeptComment } from '../domain/comment'
import { newReply, replyPrompt, THREAD_CLOSED } from '../domain/thread'
import { readComments, saveComment } from './comments'
import { addressOf } from '../adapters/folder-address'
import type { ReviewedFolder } from '../adapters/reviewed-folder'
import { attachedSession } from './attached-sessions'

export const threadOf = async (reviewed: ReviewedFolder, id?: string): Promise<KeptComment> => {
  const comments = await readComments(reviewed.core, reviewed.folder)
  const thread = comments.find(candidate => candidate.id === id && candidate.state)
  if (!thread) throw new Problem('refused', THREAD_CLOSED)
  return thread
}

export const saveThread = async (reviewed: ReviewedFolder, thread: KeptComment): Promise<void> => {
  const { core, folder } = reviewed
  await saveComment(core, folder, thread)
  await core.publish({ name: 'review-thread-changed', address: addressOf(folder), data: { id: thread.id } })
}

export const replyInThread = async (reviewed: ReviewedFolder, commandId: string, id?: string, text?: string) => {
  if (!text?.trim()) throw new Problem('invalid-input', 'A reply needs a text.')
  const { core, folder } = reviewed
  const thread = await threadOf(reviewed, id)

  const { branch } = await reviewed.readBranch()
  const address = await attachedSession(core, folder, branch)
  const input = { text: replyPrompt(folder, thread, text) }
  await core.request('send-session-message', { address, input, commandId: `${commandId}:reply` })

  const current = await threadOf(reviewed, id)
  const replies = [...(current.replies ?? []), newReply('you', text)]
  await saveThread(reviewed, { ...current, state: 'waiting', replies })
}
