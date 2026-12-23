import type { Core, NewLink } from '../../../packages/sdk/src'
import { changeAddress, folderAddress, partAddress, runAddress, ticketAddress } from './addresses'
import { partsOf, subTasksOf } from './parts'
import type { Part, Run, RunRecord, Settings } from './types'

const OWN_ID = 'delivery'
const LINK_NAMES = ['delivery.has-part', 'work.contains', 'work.delivers', 'change.built-in']

const partLinks = ({ pr, subTask, lane }: Part, key: string, settings: Settings): NewLink[] => {
  const hasPart = { from: runAddress(key), name: 'delivery.has-part', to: partAddress(key, pr) }
  const change = changeAddress(settings, lane?.prUrl)
  if (!change) return [hasPart]

  const delivers = { from: ticketAddress(settings, subTask), name: 'work.delivers', to: change }
  if (!lane?.worktree) return [hasPart, delivers]

  const folder = folderAddress(settings, lane.worktree)
  return [hasPart, delivers, { from: change, name: 'change.built-in', to: folder }]
}

const parentOf = ({ key, record }: Run): string => record.parent ?? record.plan?.parent?.key ?? key

export const linksOf = (run: Run, settings: Settings): NewLink[] => {
  const parent = parentOf(run)
  const contains = subTasksOf(run.record)
    .filter(subTask => subTask !== parent)
    .map(subTask => ({
      from: ticketAddress(settings, parent),
      name: 'work.contains',
      to: ticketAddress(settings, subTask),
    }))
  const fromParts = partsOf(run.record).flatMap(part => partLinks(part, run.key, settings))

  return [...contains, ...fromParts]
}

const identityOf = ({ from, name, to }: NewLink): string => JSON.stringify([from, name, to])

export const syncLinks = async (core: Core, settings: Settings): Promise<void> => {
  const documents = await core.list<RunRecord>('runs')
  const wanted = documents.flatMap(document => linksOf({ key: document.key, record: document.value }, settings))
  const known = await core.links({ names: LINK_NAMES })
  const own = known.filter(link => link.by === OWN_ID)

  const wantedIds = new Set(wanted.map(identityOf))
  const ownIds = new Set(own.map(identityOf))
  const links = wanted.filter(link => !ownIds.has(identityOf(link)))
  const unlinks = own
    .filter(link => !wantedIds.has(identityOf(link)))
    .map(({ from, name, to }) => ({ from, name, to }))

  if (links.length + unlinks.length > 0) await core.commit({ links, unlinks })
}
