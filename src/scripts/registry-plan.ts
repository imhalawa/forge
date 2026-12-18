import {
  asList, asObject, formatList, isObject, isPresent, isText, isTruthy, RegistryError,
  type JsonObject, type JsonValue,
} from './json'
import type { Registry } from './registry'

const ROW_FIELDS: readonly string[] = ['name', 'title', 'hold', 'mergeAfter', 'criteria', 'rules', 'steps', 'tests']
const LANE_FACT_FIELDS: readonly string[] = ['prUrl', 'repo', 'prNumber']
const DEPLOYED_TO: readonly string[] = ['testing', 'acceptance', 'production']

export function setPlan(registry: Registry, plan: unknown): Registry {
  if (!isObject(plan) || !Array.isArray(plan.prs)) throw new RegistryError('a plan is an object with a prs list')
  const parent = plan.parent
  if (isPresent(parent) && !(isObject(parent) && isText(parent.key))) {
    throw new RegistryError("a plan's parent is an object with a key")
  }
  if (isPresent(plan.trackerUrl) && !isText(plan.trackerUrl)) throw new RegistryError("a plan's trackerUrl is a string")
  if (plan.prs.some((row) => isObject(row) && Object.hasOwn(row, 'title') && !isText(row.title))) {
    throw new RegistryError("a row's title is a string")
  }
  const done = plan.done
  if (isPresent(done) && !(Array.isArray(done) && done.every((item) => isObject(item) && isText(item.criterion)))) {
    throw new RegistryError("a plan's done is a list of {criterion, by, source, how}")
  }
  const rowsBefore = asList(asObject(registry.plan).prs).filter(isObject)
  for (const row of plan.prs.filter(isObject)) {
    const old = rowsBefore.find((candidate) => candidate.pr === row.pr)
    if (old && !Object.hasOwn(row, 'tests') && Object.hasOwn(old, 'tests') && JSON.stringify(old.rules) === JSON.stringify(row.rules)) row.tests = old.tests
  }
  const before = asList(asObject(registry.plan).done).filter(isObject)
  if (before.length > 0) {
    plan.done = keepDone(before, isPresent(done) ? (done as JsonObject[]) : [])
    remapVerify(registry, before, plan.done as JsonObject[])
  }
  registry.plan = plan
  return registry
}

const doneGroup = (item: JsonObject): string => (isText(item.subTask) ? item.subTask : '')
const doneId = (item: JsonObject): string => `${doneGroup(item)}\n${String(item.criterion)}`

function keepDone(before: JsonObject[], after: JsonObject[]): JsonObject[] {
  const restated = new Set(after.map(doneGroup))
  const placed = new Set<string>()
  const result: JsonObject[] = []
  for (const item of before) {
    const group = doneGroup(item)
    if (!restated.has(group)) result.push(item)
    else if (!placed.has(group)) {
      placed.add(group)
      result.push(...after.filter(next => doneGroup(next) === group))
    }
  }
  return [...result, ...after.filter(next => !placed.has(doneGroup(next)))]
}

function remapVerify(registry: Registry, before: JsonObject[], after: JsonObject[]): void {
  const verify = asObject(registry.verify)
  if (Object.keys(verify).length === 0) return
  const byId = new Map(before.flatMap((item, index) => (Object.hasOwn(verify, String(index)) ? [[doneId(item), verify[String(index)]]] : [])))
  registry.verify = Object.fromEntries(after.flatMap((item, index) => (byId.has(doneId(item)) ? [[String(index), byId.get(doneId(item))!]] : [])))
}

function fillPlanTasks(plan: JsonObject, rows: JsonObject[], tasks: JsonValue[], filled: string[]): void {
  for (const task of tasks) {
    if (!isObject(task) || !isText(task.key)) continue
    if (rows.some((row) => row.subTask === task.key)) continue
    const planTasks = Array.isArray(plan.tasks) ? plan.tasks : (plan.tasks = [])
    const known = planTasks.filter(isObject).find((existing) => existing.key === task.key)
    if (!known) {
      const copied = ['key', 'title', 'status'].filter((field) => Object.hasOwn(task, field))
      planTasks.push(Object.fromEntries(copied.map((field) => [field, task[field] ?? null])))
      filled.push(`task ${task.key}`)
      continue
    }
    if (isText(task.status) && known.status !== task.status) {
      known.status = task.status
      filled.push(`status ${task.key}`)
    }
    if (isText(task.title) && !isTruthy(known.title)) known.title = task.title
  }
}

function fillPlan(plan: JsonObject, facts: JsonObject, filled: string[]): void {
  const parent = facts.parent
  if (isObject(parent) && isText(parent.key) && !isTruthy(plan.parent)) {
    plan.parent = parent
    filled.push('parent')
  }
  const trackerUrl = facts.trackerUrl
  if (isText(trackerUrl) && !isTruthy(plan.trackerUrl)) {
    plan.trackerUrl = trackerUrl
    filled.push('trackerUrl')
  }
  const doneStatus = facts.doneStatus
  if (isText(doneStatus) && doneStatus.trim() !== '' && !isTruthy(plan.doneStatus)) {
    plan.doneStatus = doneStatus
    filled.push('doneStatus')
  }
  const titles = asObject(facts.titles)
  const names = asObject(facts.names)
  const rows = asList(plan.prs).filter(isObject)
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
  fillPlanTasks(plan, rows, asList(facts.tasks), filled)
}

export function fill(registry: Registry, facts: JsonObject): string[] {
  const filled: string[] = []
  if (isObject(registry.plan)) fillPlan(registry.plan, facts, filled)
  const factsByLane = asObject(facts.lanes)
  for (const lane of registry.lanes) {
    const laneFacts = asObject(isText(lane.id) ? factsByLane[lane.id] : undefined)
    for (const [field, value] of Object.entries(laneFacts)) {
      if (LANE_FACT_FIELDS.includes(field) && value !== null && !isTruthy(lane[field])) {
        lane[field] = value
        filled.push(`${field} ${lane.id}`)
      }
    }
  }
  return filled
}

function isTextList(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => isText(item) && item.trim() !== '')
}

function isValidMergeAfter(after: JsonValue, rows: JsonObject[]): boolean {
  return isObject(after)
    && rows.some((row) => row.pr === after.pr)
    && isText(after.deployedTo)
    && DEPLOYED_TO.includes(after.deployedTo)
}

export function patchRow(registry: Registry, pullRequest: string, fields: JsonObject): Registry {
  const unknown = Object.keys(fields).filter((field) => !ROW_FIELDS.includes(field)).sort()
  if (unknown.length > 0) {
    throw new RegistryError(`row takes only ${formatList([...ROW_FIELDS].sort())}, not ${formatList(unknown)}`)
  }
  const rows = asList(asObject(registry.plan).prs).filter(isObject)
  const row = rows.find((existing) => existing.pr === pullRequest)
  if (!row) throw new RegistryError(`no plan row ${pullRequest}`)
  const after = fields.mergeAfter
  if (isPresent(after) && !isValidMergeAfter(after as JsonValue, rows)) {
    throw new RegistryError('mergeAfter is {pr: <a plan row>, deployedTo: testing|acceptance|production}')
  }
  for (const field of ['criteria', 'rules']) {
    if (Object.hasOwn(fields, field) && !isTextList(fields[field])) throw new RegistryError(`${field} is a list of text`)
  }
  const criteria = Object.hasOwn(fields, 'criteria') ? fields.criteria : row.criteria
  const rules = Object.hasOwn(fields, 'rules') ? fields.rules : row.rules
  const changesPair = Object.hasOwn(fields, 'criteria') || Object.hasOwn(fields, 'rules')
  if (changesPair && Array.isArray(criteria) && Array.isArray(rules) && criteria.length !== rules.length) {
    throw new RegistryError('criteria and rules must have the same length: one plain rule per criterion')
  }
  if (Object.hasOwn(fields, 'steps') && fields.steps !== null) {
    const steps = fields.steps
    if (!Array.isArray(steps) || !steps.every(isTextList)) throw new RegistryError('steps is a list of Gherkin lines per rule')
    if (Array.isArray(rules) && steps.length !== rules.length) throw new RegistryError('steps and rules must have the same length: one scenario per rule')
  }
  if (Object.hasOwn(fields, 'tests') && fields.tests !== null) {
    const tests = fields.tests
    if (!Array.isArray(tests) || !tests.every(isTextList)) throw new RegistryError("tests is a list of each rule's test names")
    if (Array.isArray(rules) && tests.length !== rules.length) throw new RegistryError('tests and rules must have the same length: one list per rule')
  }
  for (const [field, value] of Object.entries(fields)) {
    if (value === null) delete row[field]
    else row[field] = value
  }
  return registry
}
