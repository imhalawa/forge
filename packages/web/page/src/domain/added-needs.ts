import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'

import { action } from './drawable-rows'

export type AddedNeed = {
  id?: string
  address: string
  title: string
  why?: string
  href?: string
  actions?: NodeAction[]
}

export type Answer = { plugin: string; value: unknown }

export type ShownNeed = AddedNeed & { key: string }

type Told = AddedNeed & { plugin: string }

const inPage: Schema = { type: 'string', pattern: '^#/' }

const answered: Schema = fields({
  needs: list(fields({ address: text, title: text }, { id: text, why: text, href: inPage, actions: list(action) })),
})

const winnersOf = (needs: Told[]): Told[] => {
  const isOwn = (need: Told) => need.address.startsWith(`${need.plugin}:`)
  const winners = new Map<string, string>()
  for (const need of [...needs.filter(one => !isOwn(one)), ...needs.filter(isOwn)]) {
    if (!winners.has(need.address)) winners.set(need.address, need.plugin)
  }
  return needs.filter(need => winners.get(need.address) === need.plugin)
}

export const addedNeeds = (answers: Answer[]): ShownNeed[] => {
  const drawable = answers.filter(({ value }) => problemsOf(value, answered).length === 0)
  const needs = drawable.flatMap(({ plugin, value }) =>
    (value as { needs: AddedNeed[] }).needs.map(need => ({ ...need, plugin })))

  return winnersOf(needs).map(({ plugin, ...need }) => ({ ...need, key: `${plugin} ${need.id ?? need.address}` }))
}
