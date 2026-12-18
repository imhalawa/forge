import { isObject, isText, type JsonObject, type JsonValue } from './json'

const KEY_PREFIX = /^(\[[A-Z][A-Z0-9]+-\d+\]\s*)?([A-Z][A-Z0-9]+-\d+[:\s]\s*)?/u
const ROW_KEY = /^S\d+·\d+$/u
const VERIFY_MEANING: Record<string, 'passed' | 'failed'> = { passed: 'passed', holds: 'passed', failed: 'failed' }
const UNKNOWN_LANE_FIELDS = ['phase', 'notesRead']

const withoutKeys = (title: string) => title.replace(KEY_PREFIX, '').trim()

const tidyLane = (lane: JsonObject, lanes: JsonObject[]): JsonObject => {
  const tidied: JsonObject = { ...lane }
  for (const field of UNKNOWN_LANE_FIELDS) delete tidied[field]
  if (isText(tidied.notes)) tidied.notes = [{ kind: 'note', text: tidied.notes }]
  if (tidied.notes === null) delete tidied.notes
  if (Array.isArray(tidied.dependsOn)) {
    tidied.dependsOn = tidied.dependsOn.map(dependency => {
      if (!isText(dependency) || !ROW_KEY.test(dependency)) return dependency
      const owner = lanes.find(other => other.pr === dependency && other.state !== 'dropped' && other.id !== lane.id)
      return isText(owner?.id) ? owner.id : dependency
    })
  }
  return tidied
}

export const tidyRegistry = (registry: JsonObject): JsonObject => {
  const tidied: JsonObject = { ...registry }
  const plan = isObject(tidied.plan) ? { ...tidied.plan } : undefined
  const rows = plan && Array.isArray(plan.prs) ? plan.prs.filter(isObject) : []
  if (plan) {
    plan.prs = rows.map(row => (isText(row.title) ? { ...row, title: withoutKeys(row.title) } : row))
    if (Array.isArray(plan.done)) {
      plan.done = plan.done.map(criterion => (isObject(criterion) && Array.isArray(criterion.how) ? { ...criterion, how: criterion.how.join('\n') } : criterion))
    }
    if (Array.isArray(plan.tasks)) {
      plan.tasks = plan.tasks.map(task => (isObject(task) && isText(task.title) ? { ...task, title: withoutKeys(task.title) } : task))
    }
    tidied.plan = plan
  }
  if (Array.isArray(tidied.lanes)) {
    const lanes = tidied.lanes.filter(isObject)
    tidied.lanes = lanes.map(lane => tidyLane(lane, lanes))
  }
  if (isObject(tidied.verify)) {
    tidied.verify = Object.fromEntries(Object.entries(tidied.verify).flatMap(([index, result]): [string, JsonValue][] => {
      const state = isObject(result) ? result.state : result
      const meaning = isText(state) ? VERIFY_MEANING[state] : undefined
      return meaning ? [[index, meaning]] : []
    }))
  }
  return tidied
}
