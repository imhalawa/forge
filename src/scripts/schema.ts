import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { problemsOf, type Schema } from '../state/json-schema'

export { problemsOf, type Schema }

export const REGISTRY_SCHEMA: Schema = JSON.parse(readFileSync(join(import.meta.dir, '..', '..', 'schemas', 'registry.schema.json'), 'utf8'))

export const registryProblems = (registry: unknown): string[] => problemsOf(registry, REGISTRY_SCHEMA)
