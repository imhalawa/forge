import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, number, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import type { Settings } from '../settings'
import { addComment } from './change-review-comment'

export const about = 'Suggests a review comment on a changed file. The user accepts or dismisses it.'
export const answersFor = ['git']
export const input = fields({ path: text, text }, { line: number, endLine: number, side: oneOf('old', 'new') })
export const output = anything
export const forAgents = true

type Input = ValueOf<typeof input>

export const suggest = async (reviewed: ReviewedFolder, request: Input) => {
  const { core, folder } = reviewed
  await addComment(reviewed, { ...request, change: 'add' }, true)
  const data = { path: request.path }
  await core.publish({ name: 'review-comment-suggested', address: addressOf(folder), data })
  await core.changed(addressOf(folder))
  return {}
}

export default async (asked: Asked<Settings, Input>) => suggest(await reviewedFolder(asked), asked.input)
