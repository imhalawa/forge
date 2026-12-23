import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { nothing, type Shape } from '@imhalawa/forge-sdk/shapes'

import { parseRunAddress } from '../domain/addresses'
import type { RunRecord } from '../domain/run'
import { RUN_CHANGES } from '../domain/run-changes'
import { applyChanges, type RunChanges } from '../domain/run-commands/apply-changes'
import { RegistryError } from '../domain/run-commands/json'
import { emptyRegistry, type Registry } from '../domain/run-commands/lanes'
import type { Settings } from '../settings'
import { syncLinks } from '../store/run-links'
import { saveAgainWhenChanged, saveRun } from '../store/runs'

export const about = 'Changes the record of one delivery. The address is delivery:<ticket key>.'
export const input: Shape<RunChanges> = RUN_CHANGES
export const output = nothing
export const forAgents = true

const applied = (before: Registry, changes: RunChanges): Registry => {
  try {
    return applyChanges(before, changes)
  } catch (error) {
    if (error instanceof RegistryError) throw new Problem('refused', error.message)
    throw error
  }
}

const change = async ({ core, settings, address, input }: Asked<Settings, RunChanges>) => {
  const { key } = parseRunAddress(address)
  const document = await core.get<Registry>('runs', key)
  const before = document?.value ?? emptyRegistry()

  const stored = applied(before, input) as unknown as RunRecord
  await saveRun(core, key, stored, document?.value as unknown as RunRecord, document?.version ?? 0)
  await syncLinks(core, settings)
  return {}
}

export default (asked: Asked<Settings, RunChanges>) => saveAgainWhenChanged(() => change(asked))
