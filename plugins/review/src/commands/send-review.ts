import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, flag, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { sendToAttached } from '../store/attached-sessions'
import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { isToSend, type KeptComment } from '../domain/comment'
import { reviewPrompt, shownComments } from '../domain/review-prompt'
import { threadInstruction } from '../domain/thread'
import type { Settings } from '../settings'
import { readComments, sendingFolders } from '../store/comments'
import { updateComment } from '../store/threads'

export const about = 'Sends all unsent comments to the agent session that built the change.'
export const answersFor = ['git']
export const input = fields({}, { agent: text, asThreads: flag })
export const output = fields({ sent: number })

type Input = ValueOf<typeof input>

type Request = {
  reviewed: ReviewedFolder
  commandId: string
  agent?: string
  asThreads?: boolean
  only?: string
}

export { NO_SESSION } from '../store/attached-sessions'

const NO_COMMENTS = 'There are no comments to send.'

const unmarked = (comment: KeptComment): KeptComment =>
  comment.state === 'waiting' ? { ...comment, state: undefined } : comment

const markAll = async (reviewed: ReviewedFolder, ids: string[], change: (comment: KeptComment) => KeptComment) => {
  for (const id of ids) await updateComment(reviewed, id, change)
}

const deliver = async ({ reviewed, commandId, agent, asThreads, only }: Request) => {
  const { core, folder } = reviewed
  const comments = await readComments(core, folder)
  const unsent = comments.filter(comment => isToSend(comment) && (only === undefined || comment.id === only))
  if (unsent.length === 0) throw new Problem('refused', NO_COMMENTS)

  const { branch } = await reviewed.readBranch()
  const prompt = reviewPrompt(folder, branch, unsent)
  const ids = unsent.map(comment => comment.id)
  const text = asThreads ? `${prompt}\n\n${threadInstruction(folder, ids)}` : prompt
  const message = { text, shown: shownComments(branch, unsent) }
  const send = async () => {
    if (!agent) return sendToAttached(reviewed, branch, `${commandId}:send`, message)
    await core.request('send-session-message', { address: agent, input: message, commandId: `${commandId}:send` })
  }

  if (asThreads) await markAll(reviewed, ids, comment => ({ ...comment, state: 'waiting' }))
  await send().catch(async error => {
    if (asThreads) await markAll(reviewed, ids, unmarked)
    throw error
  })
  await markAll(reviewed, ids, comment => ({ ...comment, isSent: true, problem: undefined }))
  const told = `Your comments on ${folder.split('/').slice(-2).join('/')} were sent`
  const data = { sent: unsent.length, text: told }
  await core.publish({ name: 'review-sent', address: addressOf(folder), data })
  await core.changed(addressOf(folder))
  return { sent: unsent.length }
}

export const sendComments = async (request: Request) => {
  const { folder } = request.reviewed
  if (sendingFolders.has(folder)) throw new Problem('running', 'These comments are already being sent.')

  sendingFolders.add(folder)
  try {
    return await deliver(request)
  } finally {
    sendingFolders.delete(folder)
  }
}

export default async (asked: Asked<Settings, Input>) => {
  const { commandId, input } = asked
  if (!commandId) throw new Problem('invalid-input', 'This command needs a commandId.')
  const reviewed = await reviewedFolder(asked)
  return sendComments({ reviewed, commandId, agent: input.agent, asThreads: input.asThreads })
}
