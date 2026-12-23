import { logProblem } from '../../../packages/sdk/src'
import { COLLECTION, type Context, isDue, refresh } from './deploys'
import { linkDeploys } from './link'
import type { ChangeFacts, Deploy } from './types'

const CATCH_UP_TRIES = 10
const ADDRESSES_PER_REQUEST = 200

let triesLeft = CATCH_UP_TRIES

const catchUp = async (context: Context): Promise<void> => {
  const { core } = context
  const links = await core.links({ names: ['work.delivers', 'deploy.runs'] })
  const linked = new Set(links.filter(link => link.name === 'deploy.runs').map(link => link.from))
  const delivered = links.filter(link => link.name === 'work.delivers').map(link => link.to)
  const changes = [...new Set(delivered)].filter(change => !linked.has(change))

  let isAllAnswered = true
  for (let start = 0; start < changes.length; start += ADDRESSES_PER_REQUEST) {
    const group = changes.slice(start, start + ADDRESSES_PER_REQUEST)
    const answers = await core.requestMany<ChangeFacts>('change.facts@1', group)

    for (const { address, value } of answers) {
      if (value) await linkDeploys(context, address!, value).catch(logProblem)
      else isAllAnswered = false
    }
  }
  triesLeft = isAllAnswered ? 0 : triesLeft - 1
}

export const followDeploys = async (context: Context): Promise<void> => {
  if (triesLeft > 0) await catchUp(context).catch(logProblem)

  const documents = await context.core.list<Deploy>(COLLECTION)
  const due = documents.filter(document => isDue(document.value, Date.now()))
  for (const { key } of due) await refresh(context, key).catch(logProblem)
}
