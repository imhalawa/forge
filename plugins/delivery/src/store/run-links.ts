import type { Core, NewLink } from '@imhalawa/forge-sdk'

import type { RunRecord } from '../domain/run'
import { linksOf } from '../domain/run-links'
import type { Settings } from '../settings'

const OWN_ID = 'delivery'
const LINK_NAMES = ['delivery.has-part', 'work.contains', 'work.delivers', 'change.built-in']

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
