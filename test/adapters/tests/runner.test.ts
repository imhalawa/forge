import { expect, test } from 'claude-code/testing'

import { outcomeOf, parseResults, withReporters } from '../../../src/adapters/tests/runner'
import { read } from '../../fixtures/states'

const FOLDER = '/home/me/.forge/tests/call-1'

test('a test command gets a reporter that writes into the folder, right after the runner so a pipe keeps its place', () => {
  expect(withReporters('dotnet test Refunds.Tests | tail -5', FOLDER))
    .toBe(`dotnet test --results-directory '${FOLDER}' --logger trx Refunds.Tests | tail -5`)
  expect(withReporters('cd api && bun test test/views', FOLDER))
    .toBe(`cd api && bun test --reporter=junit --reporter-outfile='${FOLDER}/0.xml' test/views`)
  expect(withReporters('npx vitest run src', FOLDER))
    .toBe(`npx vitest run --reporter=default --reporter=junit --outputFile.junit='${FOLDER}/0.xml' src`)
  expect(withReporters('npx jest refunds', FOLDER)).toBe(`npx jest --json --outputFile='${FOLDER}/0.json' refunds`)
  expect(withReporters('pytest -q', FOLDER)).toBe(`pytest --junitxml='${FOLDER}/0.xml' -q`)
})

test('two runs in one command write two files', () => {
  expect(withReporters('bun test a && bun test b', FOLDER))
    .toBe(`bun test --reporter=junit --reporter-outfile='${FOLDER}/0.xml' a && bun test --reporter=junit --reporter-outfile='${FOLDER}/1.xml' b`)
})

test('a command that is no test run, names a runner in quotes, or already sets a reporter is left as it is', () => {
  expect(withReporters('git status', FOLDER)).toBeNull()
  expect(withReporters('grep -rn "dotnet test" .', FOLDER)).toBeNull()
  expect(withReporters('npm i ts-jest', FOLDER)).toBeNull()
  expect(withReporters('dotnet test --logger "console;verbosity=normal"', FOLDER)).toBeNull()
  expect(withReporters('bun test --reporter=junit --reporter-outfile=x.xml', FOLDER)).toBeNull()
})

test('a TRX file reads into each test and its outcome', () => {
  const trx = '<TestRun><Results>'
    + '<UnitTestResult testId="1" testName="Refunds.RetryTests.Retries_on_503" outcome="Passed" />'
    + '<UnitTestResult outcome="Failed" testName="Refunds.RetryTests.Gives_up(times: 3)" testId="2">'
    + '<UnitTestResult testName="Refunds.RetryTests.Later" outcome="NotExecuted" />'
    + '</Results></TestRun>'
  expect(parseResults('a.trx', trx, read)).toEqual([
    { name: 'Refunds.RetryTests.Retries_on_503', outcome: 'passed' },
    { name: 'Refunds.RetryTests.Gives_up(times: 3)', outcome: 'failed' },
    { name: 'Refunds.RetryTests.Later', outcome: 'skipped' },
  ])
})

test('a JUnit file reads each case under its suite', () => {
  const junit = '<testsuites><testsuite name="s">'
    + '<testcase name="retries on a 503" classname="refunds" time="0.1" />'
    + '<testcase name="gives up &amp; logs" classname="refunds"><failure message="no">trace</failure></testcase>'
    + '<testcase name="later" classname="refunds"><skipped /></testcase>'
    + '</testsuite></testsuites>'
  expect(parseResults('0.xml', junit, read)).toEqual([
    { name: 'refunds.retries on a 503', outcome: 'passed' },
    { name: 'refunds.gives up & logs', outcome: 'failed' },
    { name: 'refunds.later', outcome: 'skipped' },
  ])
})

test('a jest report reads each test by its full name, and a broken file reads as none', () => {
  const report = JSON.stringify({ testResults: [{ assertionResults: [{ fullName: 'refunds retries', status: 'passed' }, { fullName: 'refunds later', status: 'pending' }] }] })
  expect(parseResults('0.json', report, read)).toEqual([{ name: 'refunds retries', outcome: 'passed' }, { name: 'refunds later', outcome: 'skipped' }])
  expect(parseResults('0.json', '{ half', read)).toEqual([])
})

test("a rule's test matches by its full name or its last part, and any failing case fails it", () => {
  const results = {
    'Refunds.RetryTests.Retries_on_503': { outcome: 'passed' },
    'Refunds.RetryTests.Gives_up(times: 3)': { outcome: 'failed' },
    'Refunds.RetryTests.Gives_up(times: 5)': { outcome: 'passed' },
    'refunds.retries on a 503': { outcome: 'passed' },
  }
  expect(outcomeOf('Refunds.RetryTests.Retries_on_503', results)).toBe('passed')
  expect(outcomeOf('Retries_on_503', results)).toBe('passed')
  expect(outcomeOf('Gives_up', results)).toBe('failed')
  expect(outcomeOf('retries on a 503', results)).toBe('passed')
  expect(outcomeOf('on_503', results)).toBeUndefined()
  expect(outcomeOf('Missing', results)).toBeUndefined()
})
