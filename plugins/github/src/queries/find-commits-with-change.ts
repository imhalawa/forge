import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import type { Settings } from '../settings'
import { carriedBy } from '../store/carrying-commits'
import { currentPullRequest } from '../store/pull-requests'

export default async (asked: Asked<Settings, InputOf<'find-commits-with-change'>>) => {
  const { core, settings, input } = asked
  const { repository, mergeCommit } = await currentPullRequest(asked, asked.address)
  if (!mergeCommit) return { carriedBy: [] }

  const commits = await carriedBy(core, ghOf(settings), { repository, mergeCommit }, input.commits)
  return { carriedBy: commits }
}
