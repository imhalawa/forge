import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'

import { type JsonObject, RegistryError } from './json'
import { merge, patch, type Registry, upsert } from './lanes'
import { patchRow } from './patch-part'
import { setPlan } from './set-plan'

export type RunChanges = {
  plan?: JsonObject
  changePart?: { pr: string; changes: JsonObject }
  lane?: JsonObject
  changeLane?: { id: string; changes: JsonObject }
  deploy?: JsonObject
  verify?: JsonObject
  cleanup?: JsonObject
  gaps?: JsonObject
}

const REGISTRY_SCHEMA = require('../../../assets/registry.schema.json') as Schema
const PROBLEMS_SHOWN = 10

const checkRegistry = (registry: Registry): void => {
  const problems = problemsOf(registry, REGISTRY_SCHEMA)
  if (problems.length === 0) return

  const shown = problems.slice(0, PROBLEMS_SHOWN).join('\n')
  const hidden = problems.length - PROBLEMS_SHOWN
  const more = hidden > 0 ? `\n…and ${hidden} more` : ''
  throw new RegistryError(`The update does not match the delivery schema, so nothing was saved:\n${shown}${more}`)
}

export const applyChanges = (before: Registry, given: RunChanges): Registry => {
  const record = structuredClone(before)
  const { plan, changePart, lane, changeLane, ...recorded } = structuredClone(given)
  if (Object.keys(given).length === 0) throw new RegistryError('The call contains nothing to change.')

  if (plan) setPlan(record, plan)
  if (changePart) patchRow(record, changePart.pr, changePart.changes)
  if (lane) upsert(record, lane)
  if (changeLane) patch(record, changeLane.id, changeLane.changes)
  for (const [name, value] of Object.entries(recorded)) merge(record, name, value)

  checkRegistry(record)
  return record
}
