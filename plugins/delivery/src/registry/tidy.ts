import { isObject, isText } from './json'
import type { JsonObject, JsonValue } from './json'

const KEY_PREFIX = /^(\[[A-Z][A-Z0-9]+-\d+\]\s*)?([A-Z][A-Z0-9]+-\d+[:\s]\s*)?/u
const ROW_KEY = /^S\d+·\d+$/u
const VERIFY_MEANING: Record<string, 'passed' | 'failed'> = { passed: 'passed', holds: 'passed', failed: 'failed' }
const UNKNOWN_LANE_FIELDS = ['phase', 'notesRead']

const withoutKeys = (title: string) => title.replace(KEY_PREFIX, '').trim()

const withShortTitle = (item: JsonValue): JsonValue => {
  if (!isObject(item) || !isText(item.title)) return item
  return { ...item, title: withoutKeys(item.title) }
}

const withJoinedHow = (criterion: JsonValue): JsonValue => {
  if (!isObject(criterion) || !Array.isArray(criterion.how)) return criterion
  return { ...criterion, how: criterion.how.join('\n') }
}

const tidyDependency = (dependency: JsonValue, lane: JsonObject, lanes: JsonObject[]): JsonValue => {
  if (!isText(dependency) || !ROW_KEY.test(dependency)) return dependency
  const owner = lanes.find(other => other.pr === dependency && other.state !== 'dropped' && other.id !== lane.id)
  return isText(owner?.id) ? owner.id : dependency
}

const tidyLane = (lane: JsonObject, lanes: JsonObject[]): JsonObject => {
  const tidied: JsonObject = { ...lane }
  for (const field of UNKNOWN_LANE_FIELDS) delete tidied[field]

  if (isText(tidied.notes)) tidied.notes = [{ kind: 'note', text: tidied.notes }]
  if (tidied.notes === null) delete tidied.notes
  if (Array.isArray(tidied.dependsOn)) {
    tidied.dependsOn = tidied.dependsOn.map(dependency => tidyDependency(dependency, lane, lanes))
  }
  return tidied
}

const tidyPlan = (plan: JsonObject): JsonObject => {
  const tidied = { ...plan }
  const rows = Array.isArray(tidied.prs) ? tidied.prs.filter(isObject) : []

  tidied.prs = rows.map(withShortTitle)
  if (Array.isArray(tidied.done)) tidied.done = tidied.done.map(withJoinedHow)
  if (Array.isArray(tidied.tasks)) tidied.tasks = tidied.tasks.map(withShortTitle)
  return tidied
}

const tidyVerify = (verify: JsonObject): JsonObject => {
  const entries = Object.entries(verify).flatMap(([index, result]): [string, JsonValue][] => {
    const state = isObject(result) ? result.state : result
    const meaning = isText(state) ? VERIFY_MEANING[state] : undefined
    return meaning ? [[index, meaning]] : []
  })
  return Object.fromEntries(entries)
}

export const tidyRegistry = (registry: JsonObject): JsonObject => {
  const tidied: JsonObject = { ...registry }

  if (isObject(tidied.plan)) tidied.plan = tidyPlan(tidied.plan)
  if (Array.isArray(tidied.lanes)) {
    const lanes = tidied.lanes.filter(isObject)
    tidied.lanes = lanes.map(lane => tidyLane(lane, lanes))
  }
  if (isObject(tidied.verify)) tidied.verify = tidyVerify(tidied.verify)
  return tidied
}
