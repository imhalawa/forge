import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { type Gh, ghJson, ghOf } from '../adapters/gh-program'
import { readRepository } from '../adapters/pull-request-reader'
import { refusalOf } from '../domain/merge-rules'
import type { PullRequest } from '../domain/pull-request'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'
import { refreshPullRequest } from '../store/pull-requests'

type MergeInput = InputOf<'merge-change'>

export const mergePullRequest = async (
  gh: Gh,
  facts: PullRequest,
  { headCommit, method }: MergeInput,
): Promise<{ mergeCommit: string }> => {
  const refusal = refusalOf(facts, headCommit)
  if (refusal) throw new Problem('refused', refusal, { url: facts.url })

  const repository = method ? undefined : await readRepository(gh, facts.repository)
  const chosen = method ?? repository!.viewerDefaultMergeMethod.toLowerCase()
  await gh(['pr', 'merge', facts.url, `--${chosen}`, '--match-head-commit', headCommit])

  const view = await ghJson<{ mergeCommit?: { oid?: string } | null }>(
    gh,
    ['pr', 'view', facts.url, '--json', 'mergeCommit'],
  )
  const mergeCommit = view.mergeCommit?.oid
  if (mergeCommit) return { mergeCommit }
  throw new Problem('unknown-outcome', 'GitHub accepted the merge, but it is not merged yet.', { url: facts.url })
}

export default async (asked: Asked<Settings, MergeInput>) => {
  const { address, input, settings } = asked
  placeOf(address, settings.host)

  const facts = await refreshPullRequest(asked, address)
  const merged = await mergePullRequest(ghOf(settings), facts, input)
  await refreshPullRequest(asked, address)
  return merged
}
