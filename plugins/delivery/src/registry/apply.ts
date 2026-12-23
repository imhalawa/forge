import { fill } from './fill'
import { isObject, RegistryError } from './json'
import type { JsonObject, JsonValue } from './json'
import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'
import { freeSlots, merge, patch, restackOrder, upsert, type Registry } from './lanes'
import { patchRow } from './patch-row'
import { setPlan } from './set-plan'

const REGISTRY_SCHEMA = require('../../assets/registry.schema.json') as Schema
const PROBLEMS_SHOWN = 10
const READ_COMMANDS: readonly string[] = ['slots', 'restack']

export type Applied = {
  record: Registry
  result?: JsonValue
  isChanged: boolean
}

const requireObject = (payload: unknown): JsonObject => {
  if (!isObject(payload)) throw new RegistryError('expected a JSON object')
  return payload
}

const checkRegistry = (registry: Registry): void => {
  const problems = problemsOf(registry, REGISTRY_SCHEMA)
  if (problems.length === 0) return

  const shown = problems.slice(0, PROBLEMS_SHOWN).join('\n')
  const hidden = problems.length - PROBLEMS_SHOWN
  const more = hidden > 0 ? `\n…and ${hidden} more` : ''
  throw new RegistryError(`the change does not fit the run schema, so nothing was stored:\n${shown}${more}`)
}

const runCommand = (registry: Registry, command: string, argument: string, payload: unknown): JsonValue | void => {
  switch (command) {
    case 'upsert':
      return upsert(registry, requireObject(payload))
    case 'patch':
      return patch(registry, argument, requireObject(payload))
    case 'set-plan':
      return setPlan(registry, payload)
    case 'fill':
      return fill(registry, requireObject(payload))
    case 'merge':
      return merge(registry, argument, payload)
    case 'row':
      return patchRow(registry, argument, requireObject(payload))
    case 'slots':
      return freeSlots(registry)
    case 'restack':
      return restackOrder(registry, argument)
    default:
      throw new RegistryError(`unknown command ${command}`)
  }
}

export const applyCommand = (before: Registry, command: string, argument: string, payload: unknown): Applied => {
  const record = structuredClone(before)
  const given = structuredClone(payload)
  const result = runCommand(record, command, argument, given) ?? undefined
  const isChanged = !READ_COMMANDS.includes(command)

  if (isChanged) checkRegistry(record)
  return { record, result, isChanged }
}
