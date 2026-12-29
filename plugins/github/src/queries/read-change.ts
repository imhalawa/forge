import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { currentPullRequest } from '../store/pull-requests'

const check = fields({ name: text, state: oneOf('waiting', 'passed', 'failed', 'skipped') }, { url: text })

const review = fields({ name: text, state: text }, { url: text, commit: text })

export const about = 'The current state of a pull request: checks, reviews and what it still needs before merging.'
export const output = fields(
  { title: text, number, state, url: text, repository: text, head: text, base: text },
  {
    draft: flag,
    headCommit: text,
    mergeCommit: text,
    mergedAt: text,
    author: text,
    additions: number,
    deletions: number,
    checks: list(check),
    reviews: list(review),
    openThreads: number,
    mergeable: flag,
    missing: list(text),
  },
)
export const timeoutSeconds = 30
export const forAgents = true

export default (asked: Asked<Settings>) => currentPullRequest(asked, asked.address)
