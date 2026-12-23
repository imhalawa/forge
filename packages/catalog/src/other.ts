import { anything, command, event, fields, flag, list, number, oneOf, query, text } from './shapes'

const testCase = fields(
  { name: text, outcome: oneOf('passed', 'failed', 'skipped') },
  { message: text, seconds: number, file: text },
)
const series = fields({ name: text, points: list(fields({ at: number, value: number })) })
const totals = { passed: number, failed: number, skipped: number }

export const otherDefinitions = [
  query('read-test-results', 'The last test results of a working folder.', {
    output: fields({ at: number, cases: list(testCase), ...totals }, { runner: text, isOutdated: flag }),
  }),
  command('record-test-results', 'Reads a result file, or the output of a test command, and keeps the results.', {
    input: fields({ folder: text }, { file: text, command: text, output: text }),
    output: fields(totals),
  }),
  event('tests-finished', 'A test run ended.', fields(totals)),
  query('read-metric', 'The values of a metric query over the last minutes.', {
    input: fields({ query: text }, { minutes: number }),
    output: fields({ series: list(series), url: text }),
    timeoutSeconds: 60,
  }),
  query('run-metric-check', 'Runs a stored check over a time window.', {
    input: fields({}, { minutes: number }),
    output: fields({ outcome: oneOf('holds', 'fails', 'no-data') }, { value: number, limit: number, url: text }),
    timeoutSeconds: 120,
  }),
  query('read-coding-rules', 'The rules to follow in a file.', {
    input: fields({ path: text }, { content: text }),
    output: fields({ rules: list(fields({ title: text, text })) }),
  }),
  query('read-web-link', 'The page of forge in the browser, for one address.', {
    input: fields({}, { about: text }),
    output: fields({ url: text }),
  }),
  event('notice-raised', 'Something the user should see.', fields({ text }, { urgent: flag, detail: anything })),
]
