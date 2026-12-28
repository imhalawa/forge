import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'
import { fields, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { isToSend } from '../domain/comment'
import { reviewPrompt } from '../domain/review-prompt'
import type { Settings } from '../settings'
import { readReviewers } from '../store/reviewers'
import { readComments, saveComment, sendingFolders } from '../store/comments'

export const about = 'Sends every unsent comment to the agent that built it.'
export const input = fields({}, { agent: text })
export const output = fields({ sent: number })

type Input = ValueOf<typeof input>

type Request = {
  reviewed: ReviewedFolder
  commandId: string
  agent?: string
}

const NO_COMMENTS = 'There are no comments to send.'
export const NO_SESSION = 'No agent session works on this folder. Open one, then send again. Your comments are kept.'
const WORKS_ON = 'agent.works-on'

const agentFor = async (core: Core, folder: string): Promise<string> => {
  const links = await core.links({ to: addressOf(folder), names: [WORKS_ON] })
  const reviewers = await readReviewers(core, folder)
  const builders = links.filter(({ from }) => !reviewers.includes(from))
  const [newest] = builders.toSorted((first, second) => second.at - first.at)
  if (newest) return newest.from
  throw new Problem('refused', NO_SESSION)
}

const deliver = async ({ reviewed, commandId, agent }: Request) => {
  const { core, folder } = reviewed
  const comments = await readComments(core, folder)
  const unsent = comments.filter(isToSend)
  if (unsent.length === 0) throw new Problem('refused', NO_COMMENTS)

  const address = agent ?? (await agentFor(core, folder))
  const { branch } = await reviewed.readBranch()
  const text = reviewPrompt(folder, branch, unsent)
  await core.request('send-session-message', { address, input: { text }, commandId: `${commandId}:send` })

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

export default async (asked: Asked<Settings, Input>) => {
  const { commandId, input } = asked
  if (!commandId) throw new Problem('invalid-input', 'This changes something, so it needs a commandId.')
  const reviewed = await reviewedFolder(asked)
  return sendComments({ reviewed, agent: input.agent, commandId })
}
