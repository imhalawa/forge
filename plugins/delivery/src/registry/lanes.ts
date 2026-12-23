import { asList, formatList, isObject, isText, isTruthy, RegistryError } from './json'
import type { JsonObject, JsonValue } from './json'

export type Lane = JsonObject
export type Registry = JsonObject & { lanes: Lane[]; maxLanes: number }
export type RestackStep = { id: JsonValue; branch: JsonValue; newBase: JsonValue }

const SLOTLESS_STATES: readonly string[] = ['merged', 'pending', 'dropped']
const MERGEABLE: readonly string[] = ['deploy', 'verify', 'cleanup', 'gaps', 'watchers']

export const emptyRegistry = (): Registry => ({ parent: null, maxLanes: 4, lanes: [] })

export const upsert = (registry: Registry, lane: Lane): void => {
  if (typeof lane.id !== 'string' || !lane.id) throw new RegistryError('a lane needs a non-empty id')

  const index = registry.lanes.findIndex(existing => existing.id === lane.id)
  if (index === -1) registry.lanes.push(lane)
  else registry.lanes[index] = lane
}

export const patch = (registry: Registry, laneId: string, fields: JsonObject): void => {
  if (Object.hasOwn(fields, 'id') && fields.id !== laneId) {
    throw new RegistryError(`patch cannot change the id of ${laneId}`)
  }
  const lane = registry.lanes.find(existing => existing.id === laneId)
  if (!lane) throw new RegistryError(`unknown lane ${laneId}`)
  Object.assign(lane, fields)
}

export const merge = (registry: Registry, key: string, value: unknown): void => {
  if (!MERGEABLE.includes(key)) {
    const allowed = formatList([...MERGEABLE].sort())
    throw new RegistryError(`merge takes one of ${allowed}, not ${key}`)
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
}

const holdsSlot = (lane: Lane): boolean => {
  const { state } = lane
  if (isText(state) && SLOTLESS_STATES.includes(state)) return false
  return !(state === 'stopped' && isTruthy(lane.prClosed))
}

export const freeSlots = (registry: Registry): number => registry.maxLanes - registry.lanes.filter(holdsSlot).length

export const restackOrder = (registry: Registry, mergedId: string): RestackStep[] => {
  const merged = registry.lanes.find(lane => lane.id === mergedId)
  if (!merged) throw new RegistryError(`unknown lane ${mergedId}`)

  return registry.lanes
    .filter(lane => asList(lane.dependsOn).includes(mergedId))
    .sort((left, right) => (String(left.id) < String(right.id) ? -1 : 1))
    .map(lane => ({ id: lane.id ?? null, branch: lane.branch ?? null, newBase: merged.base ?? null }))
}
