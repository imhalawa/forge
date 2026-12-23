import type { Asked } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { currentPullRequest } from '../store/pull-requests'

export const forAgents = true

export default (asked: Asked<Settings>) => currentPullRequest(asked, asked.address)
