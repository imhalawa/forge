import type { Mentions } from '../../types'
import { keysIn } from './registry'

export type { Mentions }

export const NO_MENTIONS: Mentions = { scores: {}, opened: [] }

export const WEIGHT = { branch: 3, prompt: 2, tool: 1 } as const

const LEAD_SCORE = 3
const LEAD_RATIO = 2

export const leader = (scores: Record<string, number>): string | undefined => {
  const [top, runnerUp] = Object.entries(scores).sort(([, first], [, second]) => second - first)
  if (!top || top[1] < LEAD_SCORE) return undefined
  return !runnerUp || top[1] >= runnerUp[1] * LEAD_RATIO ? top[0] : undefined
}

export const mention = (mentions: Mentions, text: string, weight: number): Mentions => {
  const keys = keysIn(text)
  if (keys.length === 0) return mentions
  const scores = { ...mentions.scores }
  for (const key of keys) scores[key] = (scores[key] ?? 0) + weight
  return { ...mentions, scores, main: leader(scores) ?? mentions.main }
}

export const onBranch = (mentions: Mentions, branch: string | undefined): Mentions =>
  !branch || branch === mentions.branch ? mentions : { ...mention(mentions, branch, WEIGHT.branch), branch }

export const toOpen = (mentions: Mentions): string | undefined =>
  mentions.main && !mentions.opened.includes(mentions.main) ? mentions.main : undefined

export const promote = (mentions: Mentions, key: string): Mentions =>
  ({ ...mentions, main: key, opened: mentions.opened.includes(key) ? mentions.opened : [...mentions.opened, key] })
