import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'

import { action } from './drawable-rows'

export type AddedNeed = { address: string; title: string; why?: string; actions?: NodeAction[] }

const answered: Schema = fields({
  needs: list(fields({ address: text, title: text }, { why: text, actions: list(action) })),
})

export const addedNeeds = (answers: unknown[], shown: string[]): AddedNeed[] => {
  const taken = new Set(shown)
  const drawable = answers.filter(answer => problemsOf(answer, answered).length === 0)
  const needs = drawable.flatMap(answer => (answer as { needs: AddedNeed[] }).needs)

  return needs.filter(({ address }) => {
    if (taken.has(address)) return false
    taken.add(address)
    return true
  })
}
