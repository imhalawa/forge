export type Outcome = 'passed' | 'failed' | 'skipped'
export type TestResult = { name: string; outcome: Outcome }

type Runner = { invocation: RegExp; alreadySet: RegExp; extension: string; flags: (target: string) => string }

const commandWord = (pattern: string) => new RegExp(`(?<=^|[\\s;&|(])${pattern}(?=\\s|$|[;&|)])`, 'g')

const DOTNET_TEST = commandWord('dotnet\\s+test')
const BUN_TEST = commandWord('bun\\s+test')
const VITEST = commandWord('vitest(?:\\s+run)?')
const JEST = commandWord('jest')
const PYTEST = commandWord('pytest')
const DOTNET_REPORTER_SET = /--logger\b|--results-directory\b/
const REPORTER_SET = /--reporter\b/
const JEST_REPORTER_SET = /--json\b|--outputFile\b/
const PYTEST_REPORTER_SET = /--junitxml\b/

const RUNNERS: readonly Runner[] = [
  { invocation: DOTNET_TEST, alreadySet: DOTNET_REPORTER_SET, extension: '', flags: folder => ` --results-directory '${folder}' --logger trx` },
  { invocation: BUN_TEST, alreadySet: REPORTER_SET, extension: '.xml', flags: file => ` --reporter=junit --reporter-outfile='${file}'` },
  { invocation: VITEST, alreadySet: REPORTER_SET, extension: '.xml', flags: file => ` --reporter=default --reporter=junit --outputFile.junit='${file}'` },
  { invocation: JEST, alreadySet: JEST_REPORTER_SET, extension: '.json', flags: file => ` --json --outputFile='${file}'` },
  { invocation: PYTEST, alreadySet: PYTEST_REPORTER_SET, extension: '.xml', flags: file => ` --junitxml='${file}'` },
]

export const withReporters = (command: string, folder: string): string | null => {
  let fileIndex = 0
  let rewritten = command
  for (const runner of RUNNERS) {
    if (runner.alreadySet.test(command)) continue
    rewritten = rewritten.replace(runner.invocation, invocation =>
      `${invocation}${runner.flags(runner.extension ? `${folder}/${fileIndex++}${runner.extension}` : folder)}`)
  }
  return rewritten === command ? null : rewritten
}

const ENTITY = /&(amp|lt|gt|quot|apos);/g
const NUMERIC_ENTITY = /&#(\d+);/g
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const TRX_RESULT = /<UnitTestResult\b[^>]*>/g
const JUNIT_CASE = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g
const JUNIT_FAILURE = /<(failure|error)\b/
const JUNIT_SKIPPED = /<skipped\b/
const CASE_ARGUMENTS = /\s*\(.*\)$/

const decode = (text: string) => text
  .replace(ENTITY, (_entity, name: string) => ENTITIES[name] ?? '')
  .replace(NUMERIC_ENTITY, (_entity, code: string) => String.fromCharCode(Number(code)))

const attribute = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
  return value === undefined ? undefined : decode(value)
}

const trxOutcome = (outcome: string | undefined): Outcome =>
  outcome === 'Passed' ? 'passed' : outcome === 'Failed' ? 'failed' : 'skipped'

const fromTrx = (text: string): TestResult[] =>
  [...text.matchAll(TRX_RESULT)].flatMap(([tag]) => {
    const name = attribute(tag, 'testName')
    return name ? [{ name, outcome: trxOutcome(attribute(tag, 'outcome')) }] : []
  })

const junitOutcome = (body: string): Outcome =>
  JUNIT_FAILURE.test(body) ? 'failed' : JUNIT_SKIPPED.test(body) ? 'skipped' : 'passed'

const fromJunit = (text: string): TestResult[] =>
  [...text.matchAll(JUNIT_CASE)].flatMap(([, tag = '', body = '']) => {
    const name = attribute(tag, 'name')
    if (!name) return []
    const suite = attribute(tag, 'classname')
    return [{ name: suite ? `${suite}.${name}` : name, outcome: junitOutcome(body) }]
  })

type JestReport = { testResults?: { assertionResults?: { fullName?: string; status?: string }[] }[] }

const jestOutcome = (status: string | undefined): Outcome =>
  status === 'passed' ? 'passed' : status === 'failed' ? 'failed' : 'skipped'

const fromJest = (text: string): TestResult[] =>
  ((JSON.parse(text) as JestReport).testResults ?? []).flatMap(file => (file.assertionResults ?? [])
    .flatMap(test => (test.fullName ? [{ name: test.fullName, outcome: jestOutcome(test.status) }] : [])))

export const parseResults = (file: string, text: string): TestResult[] => {
  try {
    if (file.endsWith('.trx')) return fromTrx(text)
    if (file.endsWith('.json')) return fromJest(text)
    if (file.endsWith('.xml')) return fromJunit(text)
  } catch {
    return []
  }
  return []
}

const matches = (name: string, wanted: string) => {
  const own = name.replace(CASE_ARGUMENTS, '')
  return own === wanted || own.endsWith(`.${wanted}`) || own.endsWith(` ${wanted}`)
}

export const outcomeOf = (wanted: string, results: Record<string, { outcome: string }>): Outcome | undefined => {
  const found = Object.entries(results).filter(([name]) => matches(name, wanted)).map(([, result]) => result.outcome)
  if (found.length === 0) return undefined
  if (found.includes('failed')) return 'failed'
  return found.includes('passed') ? 'passed' : 'skipped'
}
