import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import type { PullRequest } from '../domain/pull-request'
import type { Settings } from '../settings'
import { currentPullRequest, storedPullRequest } from '../store/pull-requests'

const count = fields({ text, icon: text, label: text })
const person = fields({ name: text, state: text, url: text })

export const about = 'How a pull request looks in the tree.'
export const output = fields(
  { label: text },
  { icon: text, state: text, tone: text, url: text, note: text, counts: list(count), people: list(person) },
)

type Look = {
  word: string
  icon: string
  tone: string
}

const lookOf = ({ state, draft, checks }: PullRequest): Look => {
  if (state === 'merged') return { word: 'Merged', icon: 'merged', tone: 'active' }
  if (state === 'closed') return { word: 'Closed', icon: 'closed', tone: 'bad' }
  if (draft) return { word: 'Draft', icon: 'pull-request-draft', tone: 'neutral' }
  if (checks.some(check => check.state === 'failed')) {
    return { word: 'Checks failed', icon: 'fail', tone: 'bad' }
  }
  return { word: 'Open', icon: 'pull-request', tone: 'good' }
}

const countsOf = ({ checks, reviews, openThreads }: PullRequest) => {
  const counts = []
  if (checks.length > 0) {
    const passed = checks.filter(check => check.state === 'passed' || check.state === 'skipped')
    counts.push({ icon: 'ci', text: `${passed.length} of ${checks.length}`, label: 'Checks passed' })
  }
  if (reviews.length > 0) {
    const approved = reviews.filter(review => review.state === 'approved')
    counts.push({ icon: 'approved', text: `${approved.length} of ${reviews.length}`, label: 'Approvals' })
  }
  if (openThreads !== undefined) {
    counts.push({ icon: 'comment', text: String(openThreads), label: 'Open review threads' })
  }
  return counts
}

export const nodeOf = (facts: PullRequest, host: string) => {
  const { word, icon, tone } = lookOf(facts)
  const isOpen = facts.state === 'open'
  const note = facts.missing[0] ?? 'Ready to merge'
  const people = facts.reviews.map(review => ({
    name: review.name,
    state: review.state,
    url: `https://${host}/${review.name}`,
  }))

  return {
    label: `#${facts.number} ${facts.title}`,
    icon,
    state: word,
    tone,
    url: facts.url,
    ...(isOpen ? { note, counts: countsOf(facts), people } : {}),
  }
}

export default async (asked: Asked<Settings>) => {
  const stored = await storedPullRequest(asked.core, asked.address)
  const pullRequest = stored?.facts ?? (await currentPullRequest(asked, asked.address))
  return nodeOf(pullRequest, asked.settings.host)
}
