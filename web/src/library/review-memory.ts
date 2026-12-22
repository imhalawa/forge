import type { WebComment } from '../../../types'

export type ReviewMemory = { path?: string; top: number; seen: Record<string, string>; sent: WebComment[] }

const EMPTY: ReviewMemory = { top: 0, seen: {}, sent: [] }
const keyOf = (worktree: string) => `forge-review:${worktree}`

export const recall = (worktree: string): ReviewMemory => {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(keyOf(worktree)) ?? '{}') as Partial<ReviewMemory> } } catch { return EMPTY }
}

export const keep = (worktree: string, memory: ReviewMemory) => localStorage.setItem(keyOf(worktree), JSON.stringify(memory))
