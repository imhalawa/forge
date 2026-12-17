import type { Mentions } from '../../types'
import { keysIn } from './registry'

export type { Mentions }

export const NO_MENTIONS: Mentions = { scores: {}, opened: [], confirmed: [] }

export const WEIGHT = { branch: 3, prompt: 2, tool: 1 } as const

const LEAD_SCORE = 3
const LEAD_RATIO = 2

export const leader = (scores: Record<string, number>): string | undefined => {
  const [top, runnerUp] = Object.entries(scores).sort(([, first], [, second]) => second - first)
  if (!top || top[1] < LEAD_SCORE) return undefined
  return !runnerUp || top[1] >= runnerUp[1] * LEAD_RATIO ? top[0] : undefined
}

const confirmedScores = (scores: Record<string, number>, confirmed: string[]) =>
  Object.fromEntries(Object.entries(scores).filter(([key]) => confirmed.includes(key)))

export const mention = (mentions: Mentions, text: string, weight: number): Mentions => {
  const keys = keysIn(text)
  if (keys.length === 0) return mentions
  const scores = { ...mentions.scores }
  for (const key of keys) scores[key] = (scores[key] ?? 0) + weight
  return { ...mentions, scores, main: leader(confirmedScores(scores, mentions.confirmed ?? [])) ?? mentions.main }
}

export const confirm = (mentions: Mentions, keys: string[]): Mentions => {
  const fresh = keys.filter(key => !(mentions.confirmed ?? []).includes(key))
  if (fresh.length === 0) return mentions
  const confirmed = [...(mentions.confirmed ?? []), ...fresh]
  const scores = { ...mentions.scores }
  for (const key of fresh) scores[key] = Math.max(scores[key] ?? 0, LEAD_SCORE)
  return { ...mentions, scores, confirmed, main: leader(confirmedScores(scores, confirmed)) ?? mentions.main }
}

export const unconfirmed = (mentions: Mentions, text: string): string[] =>
  keysIn(text).filter(key => !(mentions.confirmed ?? []).includes(key))

export const onBranch = (mentions: Mentions, branch: string | undefined): Mentions =>
  !branch || branch === mentions.branch ? mentions : { ...confirm(mention(mentions, branch, WEIGHT.branch), keysIn(branch)), branch }

export const toOpen = (mentions: Mentions): string | undefined =>
  mentions.main && !mentions.opened.includes(mentions.main) ? mentions.main : undefined

export const promote = (mentions: Mentions, key: string): Mentions =>
  ({ ...mentions, main: key, opened: mentions.opened.includes(key) ? mentions.opened : [...mentions.opened, key] })

const USER_ORIGINS: readonly string[] = ['composer', 'bridge', 'sdk', 'slack-ping']

export const byUser = (origin: { kind: string } | undefined): boolean => !origin || USER_ORIGINS.includes(origin.kind)
