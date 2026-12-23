import { asList, asObject, isObject, isText, isTruthy } from './json'
import type { JsonObject, JsonValue } from './json'
import type { Registry } from './lanes'

const LANE_FACT_FIELDS: readonly string[] = ['prUrl', 'repo', 'prNumber']
const TASK_FIELDS: readonly string[] = ['key', 'title', 'status']

const fillTask = (plan: JsonObject, task: JsonObject, key: string, filled: string[]): void => {
  const planTasks = Array.isArray(plan.tasks) ? plan.tasks : (plan.tasks = [])
  const known = planTasks.filter(isObject).find(existing => existing.key === key)

  if (!known) {
    const copied = TASK_FIELDS.filter(field => Object.hasOwn(task, field))
    planTasks.push(Object.fromEntries(copied.map(field => [field, task[field] ?? null])))
    filled.push(`task ${key}`)
    return
  }
  if (isText(task.status) && known.status !== task.status) {
    known.status = task.status
    filled.push(`status ${key}`)
  }
  if (isText(task.title) && !isTruthy(known.title)) known.title = task.title
}

const fillPlanTasks = (plan: JsonObject, rows: JsonObject[], tasks: JsonValue[], filled: string[]): void => {
  for (const task of tasks) {
    if (!isObject(task) || !isText(task.key)) continue
    if (rows.some(row => row.subTask === task.key)) continue
    fillTask(plan, task, task.key, filled)
  }
}

const fillHeading = (plan: JsonObject, facts: JsonObject, filled: string[]): void => {
  const { parent, trackerUrl, doneStatus } = facts

  if (isObject(parent) && isText(parent.key) && !isTruthy(plan.parent)) {
    plan.parent = parent
    filled.push('parent')
  }
  if (isText(trackerUrl) && !isTruthy(plan.trackerUrl)) {
    plan.trackerUrl = trackerUrl
    filled.push('trackerUrl')
  }
  if (isText(doneStatus) && doneStatus.trim() !== '' && !isTruthy(plan.doneStatus)) {
    plan.doneStatus = doneStatus
    filled.push('doneStatus')
  }
}

const fillRows = (rows: JsonObject[], facts: JsonObject, filled: string[]): void => {
  const titles = asObject(facts.titles)
  const names = asObject(facts.names)

  for (const row of rows) {
    const title = isText(row.subTask) ? titles[row.subTask] : undefined
    if (isText(title) && !isTruthy(row.title)) {
      row.title = title
      filled.push(`title ${row.pr}`)
    }
    const name = isText(row.pr) ? names[row.pr] : undefined
    if (isText(name) && name.trim() !== '' && !isTruthy(row.name)) {
      row.name = name
      filled.push(`name ${row.pr}`)
    }
  }
}

const fillLanes = (registry: Registry, facts: JsonObject, filled: string[]): void => {
  const factsByLane = asObject(facts.lanes)

  for (const lane of registry.lanes) {
    const laneFacts = asObject(isText(lane.id) ? factsByLane[lane.id] : undefined)
    for (const [field, value] of Object.entries(laneFacts)) {
      if (!LANE_FACT_FIELDS.includes(field) || value === null || isTruthy(lane[field])) continue
      lane[field] = value
      filled.push(`${field} ${lane.id}`)
    }
  }
}

export const fill = (registry: Registry, facts: JsonObject): string[] => {
  const filled: string[] = []
  const { plan } = registry

  if (isObject(plan)) {
    const rows = asList(plan.prs).filter(isObject)
    fillHeading(plan, facts, filled)
    fillRows(rows, facts, filled)
    fillPlanTasks(plan, rows, asList(facts.tasks), filled)
  }
  fillLanes(registry, facts, filled)
  return filled
}
