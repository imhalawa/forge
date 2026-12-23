import type { Core } from '@imhalawa/forge-sdk'

import { isCarriedBy, type Merge } from '../adapters/commit-comparison'
import type { Gh } from '../adapters/gh-program'

const COLLECTION = 'carried'
const COMPARED_AT_ONCE = 2

export const carriedBy = async (core: Core, gh: Gh, merge: Merge, commits: string[]): Promise<string[]> => {
  const document = await core.get<Record<string, boolean>>(COLLECTION, merge.mergeCommit)
  const known = { ...document?.value }
  const unknown = commits.filter(commit => known[commit] === undefined)

  for (let start = 0; start < unknown.length; start += COMPARED_AT_ONCE) {
    const batch = unknown.slice(start, start + COMPARED_AT_ONCE)
    const answers = await Promise.all(batch.map(commit => isCarriedBy(gh, merge, commit)))
    batch.forEach((commit, index) => {
      known[commit] = answers[index] === true
    })
  }

  if (unknown.length > 0) await core.put(COLLECTION, merge.mergeCommit, known)
  return commits.filter(commit => known[commit])
}
