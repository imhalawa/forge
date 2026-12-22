import type { WebReview } from '../../../types'

export type Access = { session: string; key: string }
export type Link = Access & { worktree: string }

const ACCESS = 'forge-access'

const readAccess = (): Access | undefined => {
  const given = new URLSearchParams(location.hash.slice(1))
  const key = given.get('key')
  if (key) {
    localStorage.setItem(ACCESS, JSON.stringify({ session: given.get('session') ?? '', key }))
    const worktree = given.get('worktree')
    const run = given.get('run')
    history.replaceState(null, '', worktree ? `/#/review/${encodeURIComponent(worktree)}` : run ? `/#/runs/${encodeURIComponent(run)}` : '/#/runs')
  }
  const kept = localStorage.getItem(ACCESS)
  return kept ? JSON.parse(kept) as Access : undefined
}

export const access = readAccess()

export const call = async <Answer>(action: string, body: object = {}): Promise<Answer> => {
  const response = await fetch(`/api/${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forge-key': access?.key ?? '' }, body: JSON.stringify({ session: access?.session ?? '', ...body }),
  }).catch(() => { throw new Error('Forge is not running. Open a Claude Code session with forge, then this page goes on by itself.') })
  const answer = await response.json() as Answer & { error?: string }
  if (!response.ok) throw new Error(answer.error ?? 'Forge could not do that.')
  return answer
}

export const ask = ({ worktree }: Link, action: string, body: object = {}): Promise<WebReview> => call<WebReview>(action, { worktree, ...body })

export const problemOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
