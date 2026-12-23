import { type Asked, Problem } from '../../../packages/sdk/src'
import { placeOf } from './address'
import { refresh } from './changes'
import { type Gh, ghJson, ghOf } from './gh'
import { readRepository } from './read'
import type { ChangeFacts, Settings } from './types'

type MergeInput = {
  headCommit: string
  method?: 'merge' | 'squash' | 'rebase'
}

export const refusalOf = (facts: ChangeFacts, headCommit: string): string | undefined => {
  if (facts.state !== 'open') return `It is already ${facts.state}.`
  if (facts.headCommit !== headCommit) return 'It has another head commit than the one you looked at.'
  if (facts.missing.length > 0 || !facts.mergeable) return `Not ready to merge. ${facts.missing.join('. ')}.`
  return undefined
}

export const mergePullRequest = async (
  gh: Gh,
  facts: ChangeFacts,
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

export const merge = async (asked: Asked<Settings, MergeInput>) => {
  const { address, input, settings } = asked
  placeOf(address, settings.host)

  const facts = await refresh(asked, address)
  const merged = await mergePullRequest(ghOf(settings), facts, input)
  await refresh(asked, address)
  return merged
}
