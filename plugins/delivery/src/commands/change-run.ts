import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { parseRunAddress } from '../domain/addresses'
import type { RunRecord } from '../domain/run'
import { applyCommand } from '../domain/run-commands/apply-command'
import { RegistryError } from '../domain/run-commands/json'
import { emptyRegistry, type Registry } from '../domain/run-commands/lanes'
import type { Settings } from '../settings'
import { syncLinks } from '../store/run-links'
import { saveRun } from '../store/runs'

export const about = 'One checked change to a record.'
export const input = fields({ command: text }, { argument: text, payload: anything })
export const output = fields({ record: anything })

export type Change = ValueOf<typeof input>

const applied = (before: Registry, { command, argument = '', payload }: Change) => {
  try {
    return applyCommand(before, command, argument, payload)
  } catch (error) {
    if (error instanceof RegistryError) throw new Problem('refused', error.message)
    throw error
  }
}

export default async ({ core, settings, address, input }: Asked<Settings, Change>) => {
  const { key } = parseRunAddress(address)
  const document = await core.get<Registry>('runs', key)
  const before = document?.value ?? emptyRegistry()

  const { record, result, isChanged } = applied(before, input)
  if (!isChanged) return { record, result }

  const stored = record as unknown as RunRecord
  await saveRun(core, key, stored, document?.value as unknown as RunRecord, document?.version ?? 0)
  await syncLinks(core, settings)
  return { record, result }
}
