import type { Gh } from './gh-program'

export type Merge = {
  repository: string
  mergeCommit: string
}

const CONTAINING = ['ahead', 'identical']
const UNKNOWN_COMMIT = 'HTTP 404'

export const isCarriedBy = async (gh: Gh, { repository, mergeCommit }: Merge, commit: string): Promise<boolean> => {
  const path = `repos/${repository}/compare/${mergeCommit}...${commit}?per_page=1`
  try {
    const status = await gh(['api', path, '--jq', '.status'])
    return CONTAINING.includes(status.trim())
  } catch (error) {
    if (String(error).includes(UNKNOWN_COMMIT)) return false
    throw error
  }
}
