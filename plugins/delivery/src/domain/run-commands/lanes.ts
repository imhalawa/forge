import {
  formatList,
  isObject,
  isText,
  isTruthy,
  type JsonObject,
  RegistryError,
} from './json'

type Lane = JsonObject
export type Registry = JsonObject & { lanes: Lane[]; maxLanes: number }

const SLOTLESS_STATES: readonly string[] = ['merged', 'pending', 'dropped']
const MERGEABLE: readonly string[] = ['deploy', 'verify', 'cleanup', 'gaps']

export const emptyRegistry = (): Registry => ({ parent: null, maxLanes: 4, lanes: [] })

export const upsert = (registry: Registry, lane: Lane): void => {
  if (typeof lane.id !== 'string' || !lane.id) throw new RegistryError('Each lane needs an id.')

  const index = registry.lanes.findIndex(existing => existing.id === lane.id)
  if (index === -1) registry.lanes.push(lane)
  else registry.lanes[index] = lane
}

export const patch = (registry: Registry, laneId: string, fields: JsonObject): void => {
  if (Object.hasOwn(fields, 'id') && fields.id !== laneId) {
    throw new RegistryError(`You cannot change the id of lane ${laneId}.`)
  }
  const lane = registry.lanes.find(existing => existing.id === laneId)
  if (!lane) throw new RegistryError(`There is no lane ${laneId}.`)
  Object.assign(lane, fields)
}

export const merge = (registry: Registry, key: string, value: unknown): void => {
  if (!MERGEABLE.includes(key)) {
    const allowed = formatList([...MERGEABLE].sort())
    throw new RegistryError(`${key} cannot be updated. Use one of ${allowed}.`)
  }
  if (!isObject(value)) throw new RegistryError('The value must be a JSON object.')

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
