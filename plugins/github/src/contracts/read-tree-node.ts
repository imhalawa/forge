import type { Asked } from '@imhalawa/forge-sdk'

import type { PullRequest } from '../domain/pull-request'
import type { Settings } from '../settings'
import { currentPullRequest, storedPullRequest } from '../store/pull-requests'

type Look = {
  word: string
  icon: string
  tone: string
}

const lookOf = ({ state, draft }: PullRequest): Look => {
  if (state === 'merged') return { word: 'Merged', icon: 'merged', tone: 'active' }
  if (state === 'closed') return { word: 'Closed', icon: 'closed', tone: 'bad' }
  if (draft) return { word: 'Draft', icon: 'pull-request-draft', tone: 'neutral' }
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
    counts.push({ icon: 'comment', text: String(openThreads), label: 'Open comments' })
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

export const readTreeNode = async (asked: Asked<Settings>) => {
  const stored = await storedPullRequest(asked.core, asked.address)
  const pullRequest = await currentPullRequest(asked, asked.address).catch(error => {
    if (stored) return stored.facts
    throw error
  })
  return nodeOf(pullRequest, asked.settings.host)
}
