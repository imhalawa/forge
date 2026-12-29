import type { Outcome, TestCase } from './test-results'

export type OutcomeWords = Record<string, Record<string, Outcome>>
type JestAssertion = { fullName?: string; status?: string }
type JestReport = { testResults?: { assertionResults?: JestAssertion[] }[] }

const ENTITY = /&(amp|lt|gt|quot|apos);/gu
const NUMERIC_ENTITY = /&#(\d+);/gu
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const TRX_RESULT = /<UnitTestResult\b[^>]*>/gu
const JUNIT_CASE = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/gu
const JUNIT_FAILURE = /<(failure|error)\b/u
const JUNIT_FAILURE_TAG = /<(?:failure|error)\b[^>]*>/u
const JUNIT_SKIPPED =/<skipped\b/u
const TRX_START = '<TestRun'
const JUNIT_START = '<testsuite'
const JSON_START = '{'

const decode = (text: string): string =>
  text
    .replace(ENTITY, (_entity, name: string) => ENTITIES[name] ?? '')
    .replace(NUMERIC_ENTITY, (_entity, code: string) => String.fromCharCode(Number(code)))

const attribute = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`\\b${name}="([^"]*)"`, 'u').exec(tag)?.[1]
  return value === undefined ? undefined : decode(value)
}

const fromWord = (name: string, word: string | undefined, words: Record<string, Outcome>): TestCase => {
  const outcome = word === undefined ? undefined : words[word]
  if (outcome) return { name, outcome }

  const message = `Unknown test status "${word ?? ''}". Add it under "Outcomes" in the Tests settings.`
  return { name, outcome: 'failed', message }
}

const fromTrx = (text: string, words: OutcomeWords): TestCase[] =>
  [...text.matchAll(TRX_RESULT)].flatMap(([tag]) => {
    const name = attribute(tag, 'testName')
    return name ? [fromWord(name, attribute(tag, 'outcome'), words.trx ?? {})] : []
  })

const junitOutcome = (body: string): Outcome => {
  if (JUNIT_FAILURE.test(body)) return 'failed'
  return JUNIT_SKIPPED.test(body) ? 'skipped' : 'passed'
}

const fromJunit = (text: string): TestCase[] =>
  [...text.matchAll(JUNIT_CASE)].flatMap(([, tag = '', body = '']) => {
    const name = attribute(tag, 'name')
    if (!name) return []

    const suite = attribute(tag, 'classname')
    const failure = JUNIT_FAILURE_TAG.exec(body)?.[0]
    const message = failure && attribute(failure, 'message')
    return [{ name: suite ? `${suite}.${name}` : name, outcome: junitOutcome(body), ...(message && { message }) }]
  })

const fromJest = (text: string, words: OutcomeWords): TestCase[] => {
  const report = JSON.parse(text) as JestReport
  const assertions = (report.testResults ?? []).flatMap(file => file.assertionResults ?? [])
  return assertions.flatMap(({ fullName, status }) =>
    fullName ? [fromWord(fullName, status, words.jest ?? {})] : [],
  )
}

export const parseResults = (text: string, words: OutcomeWords): TestCase[] => {
  try {
    if (text.includes(TRX_START)) return fromTrx(text, words)
    if (text.trimStart().startsWith(JSON_START)) return fromJest(text, words)
    if (text.includes(JUNIT_START)) return fromJunit(text)
  } catch {
    return []
  }
  return []
}
