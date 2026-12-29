import { asList, asObject, isObject, isPresent, isText, type JsonObject, RegistryError } from './json'
import type { Registry } from './lanes'

const doneGroup = (item: JsonObject): string => (isText(item.subTask) ? item.subTask : '')

const doneId = (item: JsonObject): string => `${doneGroup(item)}\n${String(item.criterion)}`

const keepDone = (before: JsonObject[], after: JsonObject[]): JsonObject[] => {
  const restated = new Set(after.map(doneGroup))
  const placed = new Set<string>()
  const result: JsonObject[] = []

  for (const item of before) {
    const group = doneGroup(item)
    if (!restated.has(group)) {
      result.push(item)
    } else if (!placed.has(group)) {
      placed.add(group)
      result.push(...after.filter(next => doneGroup(next) === group))
    }
  }
  return [...result, ...after.filter(next => !placed.has(doneGroup(next)))]
}

const remapVerify = (registry: Registry, before: JsonObject[], after: JsonObject[]): void => {
  const verify = asObject(registry.verify)
  if (Object.keys(verify).length === 0) return

  const byId = new Map(
    before.flatMap((item, index) =>
      Object.hasOwn(verify, String(index)) ? [[doneId(item), verify[String(index)]!] as const] : [],
    ),
  )
  const remapped = after.flatMap((item, index) => {
    const result = byId.get(doneId(item))
    return result === undefined ? [] : [[String(index), result] as const]
  })
  registry.verify = Object.fromEntries(remapped)
}

const checkPlan = (plan: unknown): JsonObject => {
  if (!isObject(plan) || !Array.isArray(plan.prs)) throw new RegistryError('The plan must be an object with a prs '
    + 'list.')

  const { parent, done, trackerUrl, prs } = plan
  if (isPresent(parent) && !(isObject(parent) && isText(parent.key))) {
    throw new RegistryError("The plan's parent must be an object with a key.")
  }
  if (isPresent(trackerUrl) && !isText(trackerUrl)) throw new RegistryError("The plan's trackerUrl must be a string.")

  const hasBadTitle = prs.some(row => isObject(row) && Object.hasOwn(row, 'title') && !isText(row.title))
  if (hasBadTitle) throw new RegistryError("The title of each part must be a string.")

  const isDoneList = Array.isArray(done) && done.every(item => isObject(item) && isText(item.criterion))
  if (isPresent(done) && !isDoneList) {
    throw new RegistryError("The plan's done must be a list of {criterion, by, source, how}.")
  }
  return plan
}

export const setPlan = (registry: Registry, payload: unknown): void => {
  const plan = checkPlan(payload)
  const rowsBefore = asList(asObject(registry.plan).prs).filter(isObject)

  for (const row of asList(plan.prs).filter(isObject)) {
    const old = rowsBefore.find(candidate => candidate.pr === row.pr)
    if (!old || Object.hasOwn(row, 'tests') || !Object.hasOwn(old, 'tests')) continue
    if (JSON.stringify(old.rules) === JSON.stringify(row.rules)) row.tests = old.tests!
  }

  const before = asList(asObject(registry.plan).done).filter(isObject)
  if (before.length > 0) {
    const restated = asList(plan.done).filter(isObject)
    const kept = keepDone(before, restated)
    plan.done = kept
    remapVerify(registry, before, kept)
  }
  registry.plan = plan
}
