import type { Asked, Core } from '@imhalawa/forge-sdk'

import { folderOf } from '../domain/folder-address'
import type { Settings } from '../settings'
import { testResults } from '../store/test-results'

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

export const readTreeNode = ({ address, core }: Asked<Settings>) => toNode(core, folderOf(address))
