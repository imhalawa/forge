import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { ghOf } from '../adapters/gh-program'
import type { Settings } from '../settings'
import { carriedBy } from '../store/carrying-commits'
import { currentPullRequest } from '../store/pull-requests'

export const about = 'Returns which of the given commits include this pull request\'s merge commit.'
export const input = fields({ commits: list(text) })
export const output = fields({ carriedBy: list(text) })
export const timeoutSeconds = 120

type Input = ValueOf<typeof input>

export default async (asked: Asked<Settings, Input>) => {
  const { core, settings, input } = asked
  const { repository, mergeCommit } = await currentPullRequest(asked, asked.address)
  if (!mergeCommit) return { carriedBy: [] }

  const commits = await carriedBy(core, ghOf(settings), { repository, mergeCommit }, input.commits)
  return { carriedBy: commits }
}
