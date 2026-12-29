import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { followUpRequest, reviewRequest } from '../domain/review-request'
import type { Settings } from '../settings'
import { readComments, toShown } from '../store/comments'
import { readReviewAgent, saveReviewAgent } from '../store/reviewers'

export const about = 'Asks the agent that reviews this change to look at it and suggest comments.'
export const answersFor = ['git']
export const output = fields({ address: text })
export const timeoutSeconds = 60

const askAgain = async (
  { core, folder }: ReviewedFolder,
  address: string,
  commandId: string,
  skill?: string,
): Promise<boolean> => {
  const comments = (await readComments(core, folder)).map(toShown)
  const input = { text: followUpRequest(addressOf(folder), comments, skill) }
  try {
    await core.request('send-session-message', { address, input, commandId: `${commandId}:again` })
    return true
  } catch (error) {
    if (error instanceof Problem && error.code === 'timeout') throw error
    return false
  }
}

export const askForReview = async (reviewed: ReviewedFolder, commandId: string, skill?: string) => {
  const { core, folder } = reviewed
  const files = await reviewed.readFiles()
  if (files.length === 0) throw new Problem('refused', 'There are no changes to review.')

  const { branch, base } = await reviewed.readBranch()
  const known = await readReviewAgent(core, folder, branch)
  if (known && await askAgain(reviewed, known, commandId, skill)) return { address: known }

  const input = { folder, title: `Review ${branch}`, brief: reviewRequest(addressOf(folder), branch, base, skill) }
  const started = await core.request<{ address: string }>('start-session', { input, commandId: `${commandId}:start` })
  await saveReviewAgent(core, folder, branch, started.address)
  return { address: started.address }
}

export default async (asked: Asked<Settings>) => {
  const { commandId } = asked
  if (!commandId) throw new Problem('invalid-input', 'This changes something, so it needs a commandId.')
  return askForReview(await reviewedFolder(asked), commandId, asked.settings.reviewSkill)
}
