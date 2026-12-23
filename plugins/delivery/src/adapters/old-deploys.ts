import { type Part, partsOf } from '../domain/part'
import type { RunRecord } from '../domain/run'

export type DeployRow = { url: string; environment: string; state: string }

const DEFAULT_ENVIRONMENTS = ['testing', 'acceptance', 'production']

const rollup = (states: string[]): string => {
  if (states.every(state => state === 'done')) return 'done'
  if (states.includes('failed')) return 'failed'
  if (states.includes('running') || states.includes('queued')) return 'running'
  if (states.includes('waiting')) return 'waiting'
  return 'pending'
}

const statesOf = (part: Part, environment: string, rows: DeployRow[]): string[] => {
  const url = part.lane?.prUrl
  if (!url) return []

  const found = rows.filter(row => row.url === url && row.environment === environment)
  return found.length > 0 ? found.map(row => row.state) : ['pending']
}

export const withDeploys = (record: RunRecord, rows: DeployRow[]): RunRecord => {
  const planned = record.plan?.environments
  const environments = planned?.length ? planned : DEFAULT_ENVIRONMENTS
  const parts = partsOf(record)
  const derived: Record<string, Record<string, string>> = {}

  for (const subTask of new Set(parts.map(part => part.subTask))) {
    const own = parts.filter(part => part.subTask === subTask)
    const urls = new Set(own.map(part => part.lane?.prUrl))
    if (!rows.some(row => urls.has(row.url))) continue

    const states = environments.map(environment => {
      const found = own.flatMap(part => statesOf(part, environment, rows))
      return [environment, rollup(found)]
    })
    derived[subTask] = Object.fromEntries(states)
  }

  if (Object.keys(derived).length === 0) return record
  return { ...record, deploy: { ...record.deploy, ...derived } }
}
