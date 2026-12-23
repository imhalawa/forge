import { logProblem, type PluginContext } from '../../../packages/sdk/src'
import { isPullRequestAddress } from './address'
import { currentFacts } from './changes'
import type { Settings } from './types'

export const watchLinked = async (context: PluginContext<Settings>): Promise<void> => {
  const links = await context.core.links()
  const ends = links.flatMap(link => [link.from, link.to])
  const addresses = new Set(ends.filter(isPullRequestAddress))

  for (const address of addresses) {
    await currentFacts(context, address).catch(logProblem)
  }
}
