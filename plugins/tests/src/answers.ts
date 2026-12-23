import { type Core, Problem } from '../../../packages/sdk/src'
import { type Run, recordRun } from './record'
import { isOutdated, readResults, stampOf, totalsOf } from './results'
import type { OutcomeWords } from './types'

const ADDRESS_PREFIX = 'tests:'

export const folderOf = (address: string): string => address.slice(ADDRESS_PREFIX.length)

export const testResults = async (core: Core, folder: string) => {
  const results = await readResults(core, folder)
  if (!results) return undefined

  const { at, runner, cases } = results
  const now = await stampOf(core, folder)
  return { at, runner, cases, ...totalsOf(cases), isOutdated: isOutdated(results, now) }
}

export const testRecord = async (core: Core, run: Run, words: OutcomeWords) => {
  const totals = await recordRun(core, run, words)
  if (totals) return totals
  throw new Problem('refused', 'No test results were found in the file or the output.')
}

export const toNode = async (core: Core, folder: string) => {
  const results = await testResults(core, folder)
  if (!results) return undefined

  const { passed, failed, skipped } = results
  const counts = [{ text: `${passed} passed` }]
  if (failed > 0) counts.push({ text: `${failed} failed` })
  if (skipped > 0) counts.push({ text: `${skipped} skipped` })

  return {
    label: 'Tests',
    icon: 'tests',
    tone: failed > 0 ? 'bad' : 'good',
    note: results.isOutdated ? 'The code changed since this run.' : undefined,
    counts,
  }
}
