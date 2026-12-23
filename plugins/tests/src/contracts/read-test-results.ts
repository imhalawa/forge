import type { Asked } from '@imhalawa/forge-sdk'

import { folderOf } from '../domain/folder-address'
import type { Settings } from '../settings'
import { testResults } from '../store/test-results'

export const readTestResults = ({ address, core }: Asked<Settings>) => testResults(core, folderOf(address))
