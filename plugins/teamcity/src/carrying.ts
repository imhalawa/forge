import { type Core, Problem } from '../../../packages/sdk/src'
import type { FindCarrying } from './rule'

export const carryingOf = (core: Core, change: string | undefined): FindCarrying => async commits => {
  if (!change) throw new Problem('no-answer', 'No pull request is linked to this deploy.')
  const input = { commits }
  const answer = await core.request<{ carriedBy: string[] }>('find-commits-with-change', { address: change, input })
  return answer.carriedBy
}
