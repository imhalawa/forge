import type { Database } from 'bun:sqlite'

import { isObject, isText, RegistryError } from '../scripts/json'
import { parseRegistry } from '../state/registry'
import { ticketUrl } from '../views/links'
import { apply, jiraGet } from './store'

const projectOf = (key: string) => key.split('-')[0]

export const fillTrackerUrls = (database: Database): void => {
  const runs = database.query<{ key: string; registry: string }, []>('select key, registry from runs').all()
    .flatMap(({ key, registry }) => { const plan = parseRegistry(registry)?.plan; return plan ? [{ key, trackerUrl: plan.trackerUrl }] : [] })
  const { source } = jiraGet(database)
  const host = isObject(source) && isText(source.cloudId) && source.cloudId.includes('.') ? `https://${source.cloudId}` : undefined
  for (const { key, trackerUrl } of runs) {
    if (trackerUrl) continue
    const known = runs.find(other => projectOf(other.key) === projectOf(key) && ticketUrl(other.trackerUrl, key))?.trackerUrl ?? host
    if (!known || !ticketUrl(known, key)) continue
    try {
      apply(database, key, 'fill', null, { trackerUrl: known })
    } catch (error) {
      if (!(error instanceof RegistryError)) throw error
    }
  }
}
