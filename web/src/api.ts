import type { WebReview } from '../../types'

export type Link = { worktree: string; session: string; key: string }

const LINK = 'forge-review'

export const readLink = (): Link | undefined => {
  const given = new URLSearchParams(location.hash.slice(1))
  if (given.get('key')) {
    sessionStorage.setItem(LINK, JSON.stringify({ worktree: given.get('worktree') ?? '', session: given.get('session') ?? '', key: given.get('key') }))
    history.replaceState(null, '', '/')
  }
  const kept = sessionStorage.getItem(LINK)
  return kept ? JSON.parse(kept) as Link : undefined
}

export const ask = async ({ key, ...link }: Link, action: string, body: object = {}): Promise<WebReview> => {
  const response = await fetch(`/api/${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forge-key': key }, body: JSON.stringify({ ...link, ...body }),
  }).catch(() => { throw new Error('Forge is not running. Open a Claude Code session with forge, then this page goes on by itself.') })
  const answer = await response.json() as WebReview & { error?: string }
  if (!response.ok) throw new Error(answer.error ?? 'Forge could not do that.')
  return answer
}
