import {
  asList,
  asObject,
  formatList,
  isObject,
  isPresent,
  isText,
  type JsonObject,
  type JsonValue,
  RegistryError,
} from './json'
import type { Registry } from './lanes'

const ROW_FIELDS: readonly string[] = ['name', 'title', 'hold', 'mergeAfter', 'criteria', 'rules', 'steps', 'tests']
const DEPLOYED_TO: readonly string[] = ['testing', 'acceptance', 'production']

const isTextList = (value: unknown): boolean =>
  Array.isArray(value) && value.every(item => isText(item) && item.trim() !== '')

const isValidMergeAfter = (after: JsonValue, rows: JsonObject[]): boolean =>
  isObject(after)
  && rows.some(row => row.pr === after.pr)
  && isText(after.deployedTo)
  && DEPLOYED_TO.includes(after.deployedTo)

const checkPerRule = (value: unknown, rules: unknown, shape: string, pairing: string): void => {
  if (!Array.isArray(value) || !value.every(isTextList)) throw new RegistryError(shape)
  if (Array.isArray(rules) && value.length !== rules.length) throw new RegistryError(pairing)
}

const checkRuleFields = (row: JsonObject, fields: JsonObject): void => {
  for (const field of ['criteria', 'rules']) {
    if (Object.hasOwn(fields, field) && !isTextList(fields[field])) {
      throw new RegistryError(`${field} is a list of text`)
    }
  }
  const criteria = Object.hasOwn(fields, 'criteria') ? fields.criteria : row.criteria
  const rules = Object.hasOwn(fields, 'rules') ? fields.rules : row.rules
  const changesPair = Object.hasOwn(fields, 'criteria') || Object.hasOwn(fields, 'rules')

  if (changesPair && Array.isArray(criteria) && Array.isArray(rules) && criteria.length !== rules.length) {
    throw new RegistryError('criteria and rules must have the same length: one plain rule per criterion')
  }
  if (Object.hasOwn(fields, 'steps') && fields.steps !== null) {
    const shape = 'steps is a list of Gherkin lines per rule'
    checkPerRule(fields.steps, rules, shape, 'steps and rules must have the same length: one scenario per rule')
  }
  if (Object.hasOwn(fields, 'tests') && fields.tests !== null) {
    const shape = "tests is a list of each rule's test names"
    checkPerRule(fields.tests, rules, shape, 'tests and rules must have the same length: one list per rule')
  }
}

export const patchRow = (registry: Registry, pullRequest: string, fields: JsonObject): void => {
  const unknown = Object.keys(fields).filter(field => !ROW_FIELDS.includes(field)).sort()
  if (unknown.length > 0) {
    const allowed = formatList([...ROW_FIELDS].sort())
    throw new RegistryError(`row takes only ${allowed}, not ${formatList(unknown)}`)
  }

  const rows = asList(asObject(registry.plan).prs).filter(isObject)
  const row = rows.find(existing => existing.pr === pullRequest)
  if (!row) throw new RegistryError(`no plan row ${pullRequest}`)

  const after = fields.mergeAfter
  if (isPresent(after) && !isValidMergeAfter(after!, rows)) {
    throw new RegistryError('mergeAfter is {pr: <a plan row>, deployedTo: testing|acceptance|production}')
  }
  checkRuleFields(row, fields)

  for (const [field, value] of Object.entries(fields)) {
    if (value === null) delete row[field]
    else row[field] = value
  }
}
