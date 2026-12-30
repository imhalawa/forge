import { Problem } from '@imhalawa/forge-sdk'

import type { KeptComment, Reply } from '../domain/comment'
import { newReply, replyPrompt, shownReply, THREAD_CLOSED } from '../domain/thread'
import { readComments, saveComment } from './comments'
import { addressOf } from '../adapters/folder-address'
import type { ReviewedFolder } from '../adapters/reviewed-folder'
import { sendToAttached } from './attached-sessions'

const writes = new Map<string, Promise<unknown>>()

export const threadOf = async (reviewed: ReviewedFolder, id?: string): Promise<KeptComment> => {
  const comments = await readComments(reviewed.core, reviewed.folder)
  const thread = comments.find(candidate => candidate.id === id && candidate.state)
  if (!thread) throw new Problem('refused', THREAD_CLOSED)
  return thread
}

const write = async (reviewed: ReviewedFolder, id: string, change: (current: KeptComment) => KeptComment) => {
  const { core, folder } = reviewed
  const comments = await readComments(core, folder)
  const current = comments.find(candidate => candidate.id === id)
  if (!current) throw new Problem('refused', THREAD_CLOSED)
  const next = change(current)
  await saveComment(core, folder, next)
  if (!current.state && !next.state) return
  await core.publish({ name: 'review-thread-changed', address: addressOf(folder), data: { id } })
  await core.changed(addressOf(folder))
}

export const updateComment = (
  reviewed: ReviewedFolder,
  id: string,
  change: (current: KeptComment) => KeptComment,
): Promise<void> => {
  const key = `${reviewed.folder}\n${id}`
  const done = (writes.get(key) ?? Promise.resolve()).then(() => write(reviewed, id, change))
  writes.set(key, done.catch(() => undefined))
  return done
}

export const updateThread = (
  reviewed: ReviewedFolder,
  id: string,
  change: (current: KeptComment) => KeptComment,
): Promise<void> =>
  updateComment(reviewed, id, current => {
    if (!current.state) throw new Problem('refused', THREAD_CLOSED)
    return change(current)
  })

const withoutReply = (thread: KeptComment, reply: Reply, before: KeptComment): KeptComment => {
  const replies = (thread.replies ?? []).filter(one => one.id !== reply.id)
  const state = thread.state === 'waiting' ? before.state : thread.state
  return { ...thread, state, replies: replies.length > 0 ? replies : undefined }
}

export const replyInThread = async (reviewed: ReviewedFolder, commandId: string, id?: string, text?: string) => {
  if (!text?.trim()) throw new Problem('invalid-input', 'A reply needs some text.')
  const before = await threadOf(reviewed, id)
  const reply = newReply('you', text)
  const { branch } = await reviewed.readBranch()

  await updateThread(reviewed, before.id, thread =>
    ({ ...thread, state: 'waiting', replies: [...(thread.replies ?? []), reply] }))
  try {
    const prompt = replyPrompt(reviewed.folder, before, reply)
    await sendToAttached(reviewed, branch, `${commandId}:reply`, { text: prompt, shown: shownReply(before, reply) })
  } catch (error) {
    await updateThread(reviewed, before.id, thread => withoutReply(thread, reply, before))
    throw error
  }
}
