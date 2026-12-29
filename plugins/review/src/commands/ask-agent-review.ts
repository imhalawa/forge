import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { reviewRequest } from '../domain/review-request'
import type { Settings } from '../settings'
import { addReviewer } from '../store/reviewers'

export const about = 'Starts an agent that reviews the change and suggests comments.'
export const answersFor = ['git']
export const output = fields({ address: text })
export const timeoutSeconds = 60

export const askForReview = async (reviewed: ReviewedFolder, commandId: string, skill?: string) => {
  const { core, folder } = reviewed
  const files = await reviewed.readFiles()
  if (files.length === 0) throw new Problem('refused', 'There are no changes to review.')

  const { branch, base } = await reviewed.readBranch()
  const input = { folder, title: `Review ${branch}`, brief: reviewRequest(addressOf(folder), branch, base, skill) }
  const started = await core.request<{ address: string }>('start-session', { input, commandId: `${commandId}:start` })
  await addReviewer(core, folder, started.address)
  return { address: started.address }
}

export default async (asked: Asked<Settings>) => {
  const { commandId } = asked
  if (!commandId) throw new Problem('invalid-input', 'This changes something, so it needs a commandId.')
  return askForReview(await reviewedFolder(asked), commandId, asked.settings.reviewSkill)
}
