import type { Core } from '../../../packages/sdk/src'
import type { Gh } from './gh'

const COLLECTION = 'carried'
const COMPARED_AT_ONCE = 2
const CONTAINING = ['ahead', 'identical']
const UNKNOWN_COMMIT = 'HTTP 404'

type Merge = {
  repository: string
  mergeCommit: string
}

const isCarriedBy = async (gh: Gh, { repository, mergeCommit }: Merge, commit: string): Promise<boolean> => {
  const path = `repos/${repository}/compare/${mergeCommit}...${commit}?per_page=1`
  try {
    const status = await gh(['api', path, '--jq', '.status'])
    return CONTAINING.includes(status.trim())
  } catch (error) {
    if (String(error).includes(UNKNOWN_COMMIT)) return false
    throw error
  }
}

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
