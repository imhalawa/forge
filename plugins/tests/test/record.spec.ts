import type { Core } from '@imhalawa/forge-sdk'
import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import settingsSchema from '../settings.schema.json'
import { type OutcomeWords, parseResults } from '../src/domain/result-file'
import { isOutdated, merged } from '../src/domain/test-results'
import { reportLocations, runnerOf } from '../src/domain/test-runner'
import { keepResults } from '../src/store/test-results'
import { casesOf } from '../src/store/test-runs'

const words = settingsSchema.properties.outcomes.default as OutcomeWords
const junit = (name: string, body = '') =>
  `<testsuites><testsuite><testcase classname="Widget" name="${name}">${body}</testcase></testsuite></testsuites>`

test('words an ended test run', async () => {
  const published: unknown[] = []
  const core = {
    get: async () => undefined,
    put: async () => 1,
    request: async () => undefined,
    publish: async (event: unknown) => void published.push(event),
  } as unknown as Core

  await keepResults(core, '/work/acme-api', [{ name: 'adds', outcome: 'failed' }])

  expect(published).toMatchObject([{ data: { text: 'Tests failed in work/acme-api: 0 passed, 1 failed' } }])
})

test('finds the runner and where its report goes', () => {
  expect(runnerOf('cd acme && bun test widget')).toBe('bun test')
  expect(runnerOf('npm i ts-jest')).toBeUndefined()
  expect(reportLocations("bun test --reporter-outfile='/tmp/a.xml'", '/acme', '/home')).toEqual(['/tmp/a.xml'])
  expect(reportLocations('dotnet test --logger trx', '/acme', '/home')).toEqual(['/acme/TestResults'])
  expect(reportLocations('pytest --junitxml ~/a.xml', '/acme', '/home')).toEqual(['/home/a.xml'])
})

test('reads each report, and never counts an unknown word as passed', () => {
  const trx = '<TestRun><UnitTestResult testName="Widget.Adds" outcome="Passed" />' +
    '<UnitTestResult testName="Widget.Odd" outcome="Surprising" /></TestRun>'
  expect(parseResults(trx, words).map(testCase => testCase.outcome)).toEqual(['passed', 'failed'])

  const jest = '{"testResults":[{"assertionResults":[{"fullName":"widget adds","status":"pending"}]}]}'
  expect(parseResults(jest, words)).toEqual([{ name: 'widget adds', outcome: 'skipped' }])

  expect(parseResults(junit('adds', '<failure/>'), words)).toEqual([{ name: 'Widget.adds', outcome: 'failed' }])
  const [told] = parseResults(junit('adds', '<failure message="expected 0, got 1">at line 3</failure>'), words)
  expect(told?.message).toBe('expected 0, got 1')
  expect(parseResults('{ broken', words)).toEqual([])
})

test('takes only reports written by this run', () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-tests-'))
  mkdirSync(join(folder, 'TestResults'))
  const old = join(folder, 'TestResults', 'old.xml')
  writeFileSync(old, junit('old'))
  utimesSync(old, new Date(0), new Date(0))
  writeFileSync(join(folder, 'TestResults', 'new.xml'), junit('new'))

  const cases = casesOf({ folder, command: 'dotnet test --logger trx' }, 0, words)
  expect(cases.map(testCase => testCase.name)).toEqual(['Widget.new'])
  rmSync(folder, { recursive: true })
})

test('results are outdated when the commit or the counts of changes differ', () => {
  const recorded = { commit: 'a', staged: 0, unstaged: 1 }
  expect(isOutdated(recorded, recorded)).toBe(false)
  expect(isOutdated(recorded, { ...recorded, unstaged: 2 })).toBe(true)
  expect(isOutdated(recorded, { ...recorded, commit: 'b' })).toBe(true)
  expect(isOutdated(recorded, {})).toBeUndefined()
  expect(isOutdated(recorded, { commit: 'a', staged: 1, unstaged: 0 })).toBe(false)
  expect(isOutdated({ ...recorded, at: 10 }, { ...recorded, changedAt: 9 })).toBe(false)
  expect(isOutdated({ ...recorded, at: 10 }, { ...recorded, changedAt: 11 })).toBe(true)

  const kept = [{ name: 'a', outcome: 'failed' as const }]
  expect(merged(kept, [{ name: 'a', outcome: 'passed' }])).toEqual([{ name: 'a', outcome: 'passed' }])
})
