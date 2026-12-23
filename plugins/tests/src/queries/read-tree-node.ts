import type { Asked, Core } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { folderOf } from '../domain/folder-address'
import type { Settings } from '../settings'
import { testResults } from '../store/test-results'

export const about = 'How the test results of a folder look in the tree.'
export const output = fields({ label: text }, { icon: text, tone: text, note: text, counts: list(fields({ text })) })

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

export default ({ address, core }: Asked<Settings>) => toNode(core, folderOf(address))
