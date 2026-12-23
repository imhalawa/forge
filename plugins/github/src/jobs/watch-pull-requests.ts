import { logProblem, type PluginContext } from '@imhalawa/forge-sdk'

import { isPullRequestAddress } from '../domain/pull-request-address'
import type { Settings } from '../settings'
import { currentPullRequest } from '../store/pull-requests'

export const watchPullRequests = async (context: PluginContext<Settings>): Promise<void> => {
  const links = await context.core.links()
  const ends = links.flatMap(link => [link.from, link.to])
  const addresses = new Set(ends.filter(isPullRequestAddress))

  for (const address of addresses) {
    await currentPullRequest(context, address).catch(logProblem)
  }
}
