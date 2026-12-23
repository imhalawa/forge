import { logProblem, readOldStore } from '@imhalawa/forge-sdk'

import type { RunRecord } from '../domain/run'
import type { JsonObject } from '../domain/run-commands/json'
import { tidyRegistry } from '../domain/run-commands/tidy-run'
import { type DeployRow, withDeploys } from './old-deploys'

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
