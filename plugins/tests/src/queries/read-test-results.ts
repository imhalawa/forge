import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { folderOf } from '../domain/folder-address'
import { totals } from '../domain/shapes'
import type { Settings } from '../settings'
import { testResults } from '../store/test-results'

const testCase = fields(
  { name: text, outcome: oneOf('passed', 'failed', 'skipped') },
  { message: text, seconds: number, file: text, at: number },
)

export const about = 'The latest test results of a working folder.'
export const output = fields({ at: number, cases: list(testCase), ...totals }, { runner: text, isOutdated: flag })
export const forAgents = true

export default ({ address, core }: Asked<Settings>) => testResults(core, folderOf(address))
