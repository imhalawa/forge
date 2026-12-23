import type { Core } from '@imhalawa/forge-sdk'

import { changeAddress } from '../domain/addresses'
import { type DeployStep, isFollowed, type PartDeploys } from '../domain/deploy-progress'
import { partsOf } from '../domain/part'
import type { RunRecord } from '../domain/run'
import type { Settings } from '../settings'

const DEPLOY_LINK = 'deploy.runs'
const NO_DEPLOY_LINK = 'deploy.not-needed'

export const readDeploys = async (
  core: Core,
  record: RunRecord,
  settings: Settings,
): Promise<Map<string, PartDeploys>> => {
  const merged = partsOf(record).filter(part => part.lane?.state === 'merged')
  const followed = merged.filter(part => isFollowed(record, part.subTask, settings))
  if (followed.length === 0) return new Map()

  const links = await core.links({ names: [DEPLOY_LINK, NO_DEPLOY_LINK] })
  const linksOf = (url: string | null | undefined) => {
    const change = changeAddress(settings, url)
    return links.filter(link => link.from === change)
  }
  const addresses = followed.flatMap(part => linksOf(part.lane?.prUrl))
    .filter(link => link.name === DEPLOY_LINK)
    .map(link => link.to)

  const answers = addresses.length > 0
    ? await core.requestMany<{ steps: DeployStep[] }>('read-deploy', [...new Set(addresses)]).catch(() => [])
    : []
  const stepsOf = new Map(answers.map(({ address, value }) => [address, value?.steps]))

  return new Map(followed.flatMap(part => {
    const own = linksOf(part.lane?.prUrl)
    if (own.length === 0) return []
    const tracks = own.filter(link => link.name === DEPLOY_LINK).map(link => stepsOf.get(link.to))
    return [[part.pr, { isNotNeeded: tracks.length === 0, tracks }] as const]
  }))
}
