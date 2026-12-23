import type { Asked } from '@imhalawa/forge-sdk'

import { type Gh, ghOf } from '../adapters/gh-program'
import type { Check, PullRequest } from '../domain/pull-request'
import type { Settings } from '../settings'
import { currentPullRequest } from '../store/pull-requests'

export const forAgents = true

const LINE_COUNT = 40
const ACTIONS_JOB = /\/actions\/runs\/\d+\/job\/(\d+)/u

const logLines = async (gh: Gh, repository: string, check: Check): Promise<string[]> => {
  const job = ACTIONS_JOB.exec(check.url ?? '')?.[1]
  if (!job) return []

  const args = ['run', 'view', '--repo', repository, '--job', job, '--log-failed']
  const log = await gh(args).catch(() => '')
  const lines = log.trimEnd().split('\n')
  return log ? lines.slice(-LINE_COUNT) : []
}

export const failuresOf = async (gh: Gh, facts: PullRequest) => {
  const failed = facts.checks.filter(check => check.state === 'failed')
  const failures = failed.map(async check => {
    const lines = await logLines(gh, facts.repository, check)
    return { name: check.name, lines, ...(check.url ? { url: check.url } : {}) }
  })
  return { failures: await Promise.all(failures) }
}

export default async (asked: Asked<Settings>) => {
  const pullRequest = await currentPullRequest(asked, asked.address)
  return failuresOf(ghOf(asked.settings), pullRequest)
}
