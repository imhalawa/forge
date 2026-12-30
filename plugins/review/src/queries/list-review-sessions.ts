import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { listReviewers } from '../store/reviewers'

export const about = 'The agent sessions that were started to review a change.'
export const output = fields({ addresses: list(text) })

export default async ({ core }: Asked<Record<string, unknown>>) => ({ addresses: await listReviewers(core) })
