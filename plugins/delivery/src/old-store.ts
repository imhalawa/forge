import { logProblem, readOldStore, type Core } from '../../../packages/sdk/src'
import type { JsonObject } from './registry/json'
import { tidyRegistry } from './registry/tidy'
import { saveRun } from './save'
import type { RunRecord } from './types'
import { withDeploys, type DeployRow } from './old-deploys'

type RunRow = { key: string; registry: string }

export const readOldRuns = (): { key: string; record: RunRecord }[] => {
  const rows = readOldStore<RunRow>('select key, registry from runs')
  if (rows.length === 0) return []

  const deploys = readOldStore<DeployRow>('select pr_url as url, env as environment, state from deploys')
  return rows.flatMap(row => {
    try {
      const stored = JSON.parse(row.registry) as JsonObject
      const tidied = tidyRegistry(stored) as unknown as RunRecord
      const record = { ...tidied, lanes: tidied.lanes ?? [] }
      return [{ key: row.key, record: withDeploys(record, deploys) }]
    } catch (error) {
      logProblem(error)
      return []
    }
  })
}

export const copyRuns = async (core: Core, runs: { key: string; record: RunRecord }[]): Promise<void> => {
  const documents = await core.list<RunRecord>('runs')
  const stored = new Map(documents.map(document => [document.key, document]))

  for (const { key, record } of runs) {
    const before = stored.get(key)
    if (JSON.stringify(before?.value) === JSON.stringify(record)) continue
    await saveRun(core, key, record, before?.value, before?.version ?? 0)
  }
}
