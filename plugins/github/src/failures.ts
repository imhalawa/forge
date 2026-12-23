import type { Gh } from './gh'
import type { ChangeFacts, Check } from './types'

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

export const failuresOf = async (gh: Gh, facts: ChangeFacts) => {
  const failed = facts.checks.filter(check => check.state === 'failed')
  const failures = failed.map(async check => {
    const lines = await logLines(gh, facts.repository, check)
    return { name: check.name, lines, ...(check.url ? { url: check.url } : {}) }
  })
  return { failures: await Promise.all(failures) }
}
