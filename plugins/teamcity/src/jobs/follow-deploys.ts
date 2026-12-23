import { logProblem } from '@imhalawa/forge-sdk'

import { type Deploy, isDue } from '../domain/deploy'
import type { MergedChange } from '../domain/merged-change'
import { linkDeploys } from '../store/deploy-links'
import { type Context, DEPLOYS, refreshDeploy } from '../store/deploys'

export const everySeconds = 30

const CATCH_UP_TRIES = 10
const ADDRESSES_PER_REQUEST = 200

let triesLeft = CATCH_UP_TRIES

const catchUp = async (context: Context): Promise<void> => {
  const { core } = context
  const links = await core.links({ names: ['work.delivers', 'deploy.runs', 'deploy.not-needed'] })
  const linked = new Set(links.filter(link => link.name !== 'work.delivers').map(link => link.from))
  const delivered = links.filter(link => link.name === 'work.delivers').map(link => link.to)
  const changes = [...new Set(delivered)].filter(change => !linked.has(change))

  let isAllAnswered = true
  for (let start = 0; start < changes.length; start += ADDRESSES_PER_REQUEST) {
    const group = changes.slice(start, start + ADDRESSES_PER_REQUEST)
    const answers = await core.requestMany<MergedChange>('read-change', group)

    for (const { address, value } of answers) {
      if (value) await linkDeploys(context, address!, value).catch(logProblem)
      else isAllAnswered = false
    }
  }
  triesLeft = isAllAnswered ? 0 : triesLeft - 1
}

export default async (context: Context): Promise<void> => {
  if (triesLeft > 0) await catchUp(context).catch(logProblem)

  const documents = await context.core.list<Deploy>(DEPLOYS)
  const due = documents.filter(document => isDue(document.value, Date.now()))
  for (const { key } of due) await refreshDeploy(context, key).catch(logProblem)
}
