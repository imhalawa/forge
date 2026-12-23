import { type Core, Problem } from '../../../packages/sdk/src'
import { gitAddress, workspaceOf } from './code'
import { ownComments, saveComment } from './comments'
import { reviewPrompt } from './prompt'
import { sendingFolders } from './sending'

export const NO_COMMENTS = 'There are no comments to send.'
export const NO_SESSION = 'No agent session works on this folder. Open one, then send again. Your comments are kept.'

const WORKS_ON = 'agent.works-on'

const agentFor = async (core: Core, folder: string): Promise<string> => {
  const links = await core.links({ to: gitAddress(folder), names: [WORKS_ON] })
  const [newest] = links.toSorted((first, second) => second.at - first.at)
  if (newest) return newest.from
  throw new Problem('refused', NO_SESSION)
}

type Request = {
  core: Core
  folder: string
  actionId: string
  agent?: string
}

const deliver = async ({ core, folder, actionId, agent }: Request) => {
  const comments = await ownComments(core, folder)
  const unsent = comments.filter(comment => !comment.isSent)
  if (unsent.length === 0) throw new Problem('refused', NO_COMMENTS)

  const address = agent ?? (await agentFor(core, folder))
  const { branch } = await workspaceOf(core, folder)
  const text = reviewPrompt(folder, branch, unsent)
  await core.request('send-session-message', { address, input: { text }, actionId: `${actionId}:send` })

  for (const comment of unsent) {
    await saveComment(core, folder, { ...comment, isSent: true })
  }
  await core.publish({ name: 'review-sent', address: `review:${folder}`, data: { sent: unsent.length } })
  return { sent: unsent.length }
}

export const sendComments = async (request: Request) => {
  if (sendingFolders.has(request.folder)) throw new Problem('running', 'These comments are being sent now.')

  sendingFolders.add(request.folder)
  try {
    return await deliver(request)
  } finally {
    sendingFolders.delete(request.folder)
  }
}
