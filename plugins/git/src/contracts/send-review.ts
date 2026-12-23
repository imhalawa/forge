import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { reviewPrompt } from '../domain/review-prompt'
import type { Settings } from '../settings'
import { ownComments, saveComment, sendingFolders } from '../store/comments'

type Request = {
  reviewed: ReviewedFolder
  actionId: string
  agent?: string
}

const NO_COMMENTS = 'There are no comments to send.'
export const NO_SESSION = 'No agent session works on this folder. Open one, then send again. Your comments are kept.'
const WORKS_ON = 'agent.works-on'

const agentFor = async (core: Core, folder: string): Promise<string> => {
  const links = await core.links({ to: addressOf(folder), names: [WORKS_ON] })
  const [newest] = links.toSorted((first, second) => second.at - first.at)
  if (newest) return newest.from
  throw new Problem('refused', NO_SESSION)
}

const deliver = async ({ reviewed, actionId, agent }: Request) => {
  const { core, folder } = reviewed
  const comments = await ownComments(core, folder)
  const unsent = comments.filter(comment => !comment.isSent)
  if (unsent.length === 0) throw new Problem('refused', NO_COMMENTS)

  const address = agent ?? (await agentFor(core, folder))
  const { branch } = await reviewed.readBranch()
  const text = reviewPrompt(folder, branch, unsent)
  await core.request('send-session-message', { address, input: { text }, actionId: `${actionId}:send` })

  for (const comment of unsent) {
    await saveComment(core, folder, { ...comment, isSent: true })
  }
  await core.publish({ name: 'review-sent', address: addressOf(folder), data: { sent: unsent.length } })
  return { sent: unsent.length }
}

export const sendComments = async (request: Request) => {
  const { folder } = request.reviewed
  if (sendingFolders.has(folder)) throw new Problem('running', 'These comments are being sent now.')

  sendingFolders.add(folder)
  try {
    return await deliver(request)
  } finally {
    sendingFolders.delete(folder)
  }
}

export const sendReview = async (asked: Asked<Settings, { agent?: string }>) => {
  const { actionId, input } = asked
  if (!actionId) throw new Problem('invalid-input', 'This changes something, so it needs an actionId.')
  const reviewed = await reviewedFolder(asked)
  return sendComments({ reviewed, agent: input.agent, actionId })
}
