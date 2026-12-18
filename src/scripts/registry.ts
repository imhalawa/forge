import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

import {
  asList, formatList, isObject, isText, isTruthy, RegistryError,
  type JsonObject, type JsonValue,
} from './json'

export type Lane = JsonObject
export type Registry = JsonObject & { lanes: Lane[]; maxLanes: number }
export type RestackStep = { id: JsonValue; branch: JsonValue; newBase: JsonValue }

const SLOTLESS_STATES: readonly string[] = ['merged', 'pending', 'dropped']
const MERGEABLE: readonly string[] = ['deploy', 'verify', 'cleanup', 'gaps', 'watchers']
const JSON_SUFFIX = '.json'
const USAGE = [
  'usage: registry.ts where <parent-key> | <path> show | slots | restack <id> | upsert [<json>] | patch <id> | set-plan | fill'
  + ' | merge deploy|verify|cleanup|gaps|watchers | row <pr>',
  '  upsert without <json>, patch, row, set-plan, fill and merge read the JSON from stdin',
  '  <path> names the run (<KEY>.json); its state lives in the forge store (forge.db) beside it',
].join('\n')
const ARITY: Readonly<Record<string, readonly number[]>> = {
  show: [2], slots: [2], restack: [3], upsert: [2, 3], patch: [3], 'set-plan': [2], fill: [2], merge: [3], row: [3],
}

export function emptyRegistry(): Registry {
  return { parent: null, maxLanes: 4, lanes: [] }
}

export function registryPath(commonDir: string, key: string): string {
  return join(commonDir, 'forge', `${key}.json`)
}

export function homeDir(): string {
  return process.env.FORGE_REGISTRY_DIR || join(homedir(), '.forge')
}

function legacyPath(key: string, workingDirectory?: string): string | null {
  const result = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: workingDirectory, encoding: 'utf8',
  })
  if (result.error) return null
  const commonDir = result.stdout.trim()
  return result.status === 0 && commonDir ? registryPath(commonDir, key) : null
}

function moveFile(from: string, to: string): void {
  try {
    renameSync(from, to)
  } catch {
    copyFileSync(from, to)
    unlinkSync(from)
  }
}

export function where(key: string, workingDirectory?: string): string {
  const path = join(homeDir(), `${key}.json`)
  const old = legacyPath(key, workingDirectory)
  if (!existsSync(path) && old && existsSync(old)) {
    mkdirSync(dirname(path), { recursive: true })
    moveFile(old, path)
  }
  return path
}

export function loadRegistry(path: string): Registry {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return emptyRegistry()
    throw error
  }
  try {
    return JSON.parse(text) as Registry
  } catch (error) {
    throw new RegistryError(`corrupt registry ${path}: ${error instanceof Error ? error.message : error}`)
  }
}

export function saveRegistry(path: string, registry: Registry): void {
  const directory = dirname(path) || '.'
  mkdirSync(directory, { recursive: true })
  const text = `${JSON.stringify(registry, null, 2)}\n`
  const temporary = join(directory, `${basename(path)}.${crypto.randomUUID()}.tmp`)
  try {
    writeFileSync(temporary, text)
    renameSync(temporary, path)
  } finally {
    rmSync(temporary, { force: true })
  }
}

export function upsert(registry: Registry, lane: Lane): Registry {
  if (typeof lane.id !== 'string' || !lane.id) throw new RegistryError('a lane needs a non-empty id')
  const index = registry.lanes.findIndex((existing) => existing.id === lane.id)
  if (index === -1) registry.lanes.push(lane)
  else registry.lanes[index] = lane
  return registry
}

export function patch(registry: Registry, laneId: string, fields: JsonObject): Registry {
  if (Object.hasOwn(fields, 'id') && fields.id !== laneId) {
    throw new RegistryError(`patch cannot change the id of ${laneId}`)
  }
  const lane = registry.lanes.find((existing) => existing.id === laneId)
  if (!lane) throw new RegistryError(`unknown lane ${laneId}`)
  Object.assign(lane, fields)
  return registry
}

export function merge(registry: Registry, key: string, value: unknown): Registry {
  if (!MERGEABLE.includes(key)) {
    throw new RegistryError(`merge takes one of ${formatList([...MERGEABLE].sort())}, not ${key}`)
  }
  if (!isObject(value)) throw new RegistryError('merge takes a JSON object')
  let record = registry[key]
  if (!isObject(record)) {
    record = {}
    registry[key] = record
  }
  for (const [name, inner] of Object.entries(value)) {
    const existing = record[name]
    if (isObject(inner) && isObject(existing)) Object.assign(existing, inner)
    else record[name] = inner
  }
  return registry
}

function holdsSlot(lane: Lane): boolean {
  const state = lane.state
  if (isText(state) && SLOTLESS_STATES.includes(state)) return false
  return !(state === 'stopped' && isTruthy(lane.prClosed))
}

export function freeSlots(registry: Registry): number {
  return registry.maxLanes - registry.lanes.filter(holdsSlot).length
}

export function restackOrder(registry: Registry, mergedId: string): RestackStep[] {
  const merged = registry.lanes.find((lane) => lane.id === mergedId)
  if (!merged) throw new RegistryError(`unknown lane ${mergedId}`)
  return registry.lanes
    .filter((lane) => asList(lane.dependsOn).includes(mergedId))
    .sort((left, right) => (String(left.id) < String(right.id) ? -1 : 1))
    .map((lane) => ({ id: lane.id ?? null, branch: lane.branch ?? null, newBase: merged.base ?? null }))
}

function readJsonObject(text: string): JsonObject {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    throw new RegistryError(`invalid JSON: ${error instanceof Error ? error.message : error}`)
  }
  if (!isObject(value)) throw new RegistryError('expected a JSON object')
  return value
}

function print(value: unknown, indent?: number): void {
  process.stdout.write(`${JSON.stringify(value, null, indent)}\n`)
}

function printError(message: string): void {
  process.stderr.write(`${message}\n`)
}

async function runStoreCommand(argv: string[], path: string, command: string): Promise<void> {
  const store = await import('../server/store')
  const { importJson } = await import('../server/store-import')
  const directory = dirname(resolve(path))
  const name = basename(path)
  const key = name.endsWith(JSON_SUFFIX) ? name.slice(0, -JSON_SUFFIX.length) : name
  const argument = argv[2]
  const database = store.connect(directory)
  try {
    importJson(database, directory)
    if (command === 'show') {
      print(store.show(database, key), 2)
    } else if (command === 'slots' || command === 'restack') {
      print(store.apply(database, key, command, argument ?? null, null))
    } else {
      const inline = command === 'upsert' && argv.length === 3
      const payload = readJsonObject(inline ? (argument ?? '') : await Bun.stdin.text())
      const result = store.apply(database, key, command, argv.length === 3 && !inline ? (argument ?? null) : null, payload)
      if (command === 'fill') print(result)
    }
  } finally {
    database.close()
  }
}

export async function main(argv: string[]): Promise<number> {
  const [first, second] = argv
  if (argv.length === 2 && first === 'where' && second !== undefined) {
    try {
      process.stdout.write(`${where(second)}\n`)
    } catch (error) {
      printError(error instanceof Error ? error.message : String(error))
      return 1
    }
    return 0
  }
  const command = argv[1]
  const arities = command === undefined ? undefined : ARITY[command]
  if (first === undefined || command === undefined || !arities || !arities.includes(argv.length)) {
    printError(USAGE)
    return 2
  }
  try {
    await runStoreCommand(argv, first, command)
  } catch (error) {
    printError(error instanceof Error ? error.message : String(error))
    return 1
  }
  return 0
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2))
